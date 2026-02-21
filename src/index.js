#!/usr/bin/env node

/**
 * Email-to-Discord Bridge
 *
 * Forwards emails to Discord webhooks with configurable filters and routing.
 */

import { ImapFlow } from 'imapflow';
import { WebhookClient, EmbedBuilder } from '@ava-avant-iconic/discord-webhook-helper';
import { readFileSync, existsSync } from 'fs';
import { join } from 'path';
import { fileURLToPath } from 'url';

const CONFIG_PATH = process.env.CONFIG_PATH || join(process.cwd(), 'config', 'config.json');
const DISCORD_WEBHOOK_URL = process.env.DISCORD_WEBHOOK_URL;
const DISCORD_WEBHOOK_USERNAME = process.env.DISCORD_WEBHOOK_USERNAME;
const DISCORD_WEBHOOK_AVATAR = process.env.DISCORD_WEBHOOK_AVATAR;

// Discord webhook client
let webhookClient = null;

/**
 * Load configuration from file
 */
function loadConfig() {
  try {
    if (existsSync(CONFIG_PATH)) {
      const content = readFileSync(CONFIG_PATH, 'utf8');
      return JSON.parse(content);
    }
  } catch (error) {
    console.error('Error loading config:', error.message);
    return getDefaultConfig();
  }
  return getDefaultConfig();
}

/**
 * Get default configuration
 */
function getDefaultConfig() {
  return {
    imap: {
      host: process.env.IMAP_HOST || 'imap.gmail.com',
      port: parseInt(process.env.IMAP_PORT) || 993,
      user: process.env.IMAP_USER,
      password: process.env.IMAP_PASSWORD,
      tls: true,
      tlsOptions: { rejectUnauthorized: false }
    },
    discord: {
      webhookUrl: DISCORD_WEBHOOK_URL,
      username: DISCORD_WEBHOOK_USERNAME,
      avatarUrl: DISCORD_WEBHOOK_AVATAR
    },
    filters: {
      allowedFrom: [],
      blockedFrom: [],
      allowedSubjects: [],
      blockedSubjects: [],
      maxBodyLength: 2000,
      includeAttachments: true,
      maxAttachmentSize: 8 * 1024 * 1024 // 8MB
    },
    routing: {
      defaultWebhook: DISCORD_WEBHOOK_URL,
      routes: {}
    }
  };
}

/**
 * Check if email should be forwarded based on filters
 */
function shouldForwardEmail(email) {
  const config = loadConfig();
  const { filters } = config;

  // Block specific senders
  if (filters.blockedFrom.length > 0) {
    const from = email.from?.value?.[0]?.address || '';
    if (filters.blockedFrom.some(pattern => {
      if (pattern.includes('*')) {
        const regex = new RegExp(pattern.replace(/\*/g, '.*'));
        return regex.test(from);
      }
      return from === pattern;
    })) {
      console.log(`Blocked email from: ${from}`);
      return false;
    }
  }

  // Allow only specific senders (if configured)
  if (filters.allowedFrom.length > 0) {
    const from = email.from?.value?.[0]?.address || '';
    if (!filters.allowedFrom.some(pattern => {
      if (pattern.includes('*')) {
        const regex = new RegExp(pattern.replace(/\*/g, '.*'));
        return regex.test(from);
      }
      return from === pattern;
    })) {
      console.log(`Email not in allowed list: ${from}`);
      return false;
    }
  }

  // Filter by subject
  const subject = email.subject || '';
  if (filters.blockedSubjects.some(pattern => subject.includes(pattern))) {
    console.log(`Blocked subject: ${subject}`);
    return false;
  }

  if (filters.allowedSubjects.length > 0) {
    if (!filters.allowedSubjects.some(pattern => subject.includes(pattern))) {
      console.log(`Subject not in allowed list: ${subject}`);
      return false;
    }
  }

  return true;
}

/**
 * Get webhook URL for routing
 */
function getWebhookUrl(email) {
  const config = loadConfig();
  const { routing, discord } = config;
  const from = email.from?.value?.[0]?.address || '';

  // Check routing rules
  for (const [pattern, webhookUrl] of Object.entries(routing.routes)) {
    if (pattern.includes('*')) {
      const regex = new RegExp(pattern.replace(/\*/g, '.*'));
      if (regex.test(from)) {
        return webhookUrl;
      }
    } else if (from === pattern) {
      return webhookUrl;
    }
  }

  return discord.webhookUrl;
}

/**
 * Create Discord embed from email
 */
function createEmailEmbed(email) {
  const config = loadConfig();
  const { filters } = config;
  const from = email.from?.value?.[0];
  const subject = email.subject || '(No subject)';
  let body = email.text || email.html || '(No body)';

  // Truncate body if too long
  if (body.length > filters.maxBodyLength) {
    body = body.slice(0, filters.maxBodyLength - 3) + '...';
  }

  const embed = new EmbedBuilder()
    .setTitle(subject)
    .setDescription(body)
    .setColor(0x5865F2) // Discord blue
    .setTimestamp()
    .setAuthor(from?.address || 'Unknown', from?.address)
    .setFooter('Email-to-Discord Bridge');

  return embed;
}

/**
 * Handle email attachments
 */
function handleAttachments(email) {
  const config = loadConfig();
  const { filters } = config;

  if (!filters.includeAttachments || !email.attachments || email.attachments.length === 0) {
    return [];
  }

  return email.attachments
    .filter(att => att.size <= filters.maxAttachmentSize)
    .map(att => ({
      name: att.filename || 'attachment',
      size: att.size,
      contentType: att.contentType
    }));
}

/**
 * Forward email to Discord
 */
async function forwardToDiscord(email) {
  if (!shouldForwardEmail(email)) {
    return;
  }

  const webhookUrl = getWebhookUrl(email);
  if (!webhookUrl) {
    console.error('No webhook URL configured');
    return;
  }

  if (!webhookClient) {
    webhookClient = new WebhookClient(webhookUrl);
  }

  try {
    const embed = createEmailEmbed(email);
    const attachments = handleAttachments(email);

    const response = await webhookClient.send({
      content: `📧 New email from **${email.from?.value?.[0]?.address || 'Unknown'}**`,
      embeds: [embed]
    }, {
      wait: false,
      maxRetries: 3,
      baseDelay: 1000
    });

    if (response.success) {
      console.log(`✅ Forwarded email: ${email.subject || '(No subject)'}`);

      // Handle attachments
      if (attachments.length > 0) {
        await webhookClient.send({
          content: `📎 Attachments: ${attachments.map(a => a.name).join(', ')}`,
        });
      }
    } else {
      console.error('❌ Failed to forward email:', response);
    }
  } catch (error) {
    console.error('Error forwarding to Discord:', error.message);
  }
}

/**
 * Process incoming emails
 */
async function processEmails() {
  const config = loadConfig();
  const { imap, filters } = config;

  console.log('📧 Starting email-to-discord bridge...');
  console.log(`IMAP Host: ${imap.host}:${imap.port}`);
  console.log(`User: ${imap.user}`);

  try {
    const imap = new ImapFlow(imap);

    imap.on('mail', async (mail) => {
      console.log(`📬 Received email: ${mail.subject || '(No subject)'}`);

      // Apply filters
      if (shouldForwardEmail(mail)) {
        await forwardToDiscord(mail);
      }

      // Mark as read
      await imap.mailAction(mail.id, 'delete');
    });

    imap.on('error', (error) => {
      console.error('IMAP Error:', error.message);
    });

    imap.on('end', () => {
      console.log('IMAP connection closed');
    });

    // Connect and start listening
    await imap.connect();

  } catch (error) {
    console.error('Failed to start IMAP client:', error.message);
    throw error;
  }
}

/**
 * Main entry point
 */
async function main() {
  try {
    const config = loadConfig();

    // Validate configuration
    if (!config.imap.user || !config.imap.password) {
      console.error('❌ IMAP credentials not configured');
      console.log('Set IMAP_USER and IMAP_PASSWORD environment variables');
      process.exit(1);
    }

    if (!config.discord.webhookUrl) {
      console.error('❌ Discord webhook URL not configured');
      console.log('Set DISCORD_WEBHOOK_URL environment variable');
      process.exit(1);
    }

    console.log('✅ Configuration loaded');
    console.log(`Filters: ${filters.allowedFrom.length} allowed, ${filters.blockedFrom.length} blocked senders`);
    console.log(`Subject filters: ${filters.allowedSubjects.length} allowed, ${filters.blockedSubjects.length} blocked patterns`);

    // Start processing emails
    await processEmails();

  } catch (error) {
    console.error('Fatal error:', error.message);
    process.exit(1);
  }
}

// Handle graceful shutdown
process.on('SIGTERM', () => {
  console.log('Received SIGTERM, shutting down gracefully...');
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('Received SIGINT, shutting down gracefully...');
  process.exit(0);
});

// Start the service
main().catch(error => {
  console.error('Unhandled error:', error);
  process.exit(1);
});
