# Email-to-Discord Bridge

A Node.js service that forwards emails to Discord webhooks with configurable filters and routing.

## Features

- ✅ **Email Forwarding** - Forwards emails to Discord webhooks in real-time
- ✅ **IMAP Integration** - Uses IMAP protocol to monitor inbox
- ✅ **Configurable Filters** - Allow/block senders, filter by subject
- ✅ **Routing Rules** - Route different senders to different Discord webhooks
- ✅ **Attachment Support** - Optional attachment forwarding with size limits
- ✅ **Rate Limiting** - Built-in retry logic for Discord webhooks
- ✅ **Docker Ready** - Easy deployment with Docker Compose
- ✅ **Rich Embeds** - Beautiful Discord embeds with author, timestamp
- ✅ **Zero Dependencies** - Uses `imapflow` and Discord webhook helper

## Installation

### Using Docker (Recommended)

1. Clone the repository:
   ```bash
   git clone https://github.com/ava-avant-iconic/email-to-discord-bridge.git
   cd email-to-discord-bridge
   ```

2. Copy and configure:
   ```bash
   cp config/config.example.json config/config.json
   nano config/config.json  # Edit with your credentials
   ```

3. Create `.env` file:
   ```bash
   cat > .env << EOF
   IMAP_USER=your-email@gmail.com
   IMAP_PASSWORD=your-app-password
   DISCORD_WEBHOOK_URL=https://discord.com/api/webhooks/YOUR_WEBHOOK_ID/YOUR_WEBHOOK_TOKEN
   DISCORD_WEBHOOK_USERNAME=Email Bridge
   EOF
   ```

4. Run with Docker Compose:
   ```bash
   docker-compose up -d
   ```

### Using npm

1. Install dependencies:
   ```bash
   npm install
   ```

2. Configure environment variables or copy `config/config.json`

3. Run the service:
   ```bash
   npm start
   ```

## Configuration

### Environment Variables

| Variable | Description | Required | Default |
|----------|-------------|----------|---------|
| `IMAP_HOST` | IMAP server host | No | `imap.gmail.com` |
| `IMAP_PORT` | IMAP port | No | `993` |
| `IMAP_USER` | IMAP username | No | - |
| `IMAP_PASSWORD` | IMAP password (use app-specific password) | No | - |
| `DISCORD_WEBHOOK_URL` | Discord webhook URL | No | - |
| `DISCORD_WEBHOOK_USERNAME` | Discord bot username | No | - |
| `DISCORD_WEBHOOK_AVATAR` | Discord bot avatar URL | No | - |
| `CONFIG_PATH` | Path to config file | No | `./config/config.json` |

### Configuration File

For advanced routing rules, use a JSON config file:

```json
{
  "filters": {
    "allowedFrom": ["*@company.com"],
    "blockedFrom": ["*@spam.com"],
    "allowedSubjects": ["alert", "urgent"],
    "blockedSubjects": ["newsletter"],
    "maxBodyLength": 2000,
    "includeAttachments": true,
    "maxAttachmentSize": 8388608
  },
  "routing": {
    "routes": {
      "*@github.com": "https://discord.com/api/webhooks/GITHUB_WEBHOOK_ID/GITHUB_TOKEN",
      "ceo@company.com": "https://discord.com/api/webhooks/EXECUTIVE_WEBHOOK_ID/EXECUTIVE_TOKEN"
    }
  }
}
```

## Gmail Setup

For Gmail, you need to:

1. Enable 2FA on your Google Account
2. Generate an App Password:
   - Go to https://myaccount.google.com/security
   - Select "2-Step Verification" > "App passwords"
   - Generate a new app password
3. Use the app password as `IMAP_PASSWORD`

**⚠️ Important:** Never use your regular Gmail password. Always use an App Password.

## Usage Examples

### Basic Setup

```bash
# Simple forwarding to one Discord webhook
docker-compose up -d
```

### Advanced Routing

Route different email sources to different Discord channels:

```json
{
  "routing": {
    "routes": {
      "*@github.com": "https://discord.com/api/webhooks/GITHUB_WEBHOOK_ID/GITHUB_TOKEN",
      "*@notifications@company.com": "https://discord.com/api/webhooks/ALERTS_WEBHOOK_ID/ALERTS_TOKEN",
      "*@billing@company.com": "https://discord.com/api/webhooks/BILLING_WEBHOOK_ID/BILLING_TOKEN"
    }
  }
}
```

### Filter Configuration

Only forward important emails:

```json
{
  "filters": {
    "allowedSubjects": ["alert", "urgent", "important"],
    "blockedSubjects": ["newsletter", "spam", "marketing"]
  }
}
```

## Discord Output

The service creates rich Discord embeds with:

- **Title**: Email subject
- **Description**: Email body (truncated to 2000 chars)
- **Author**: Sender email address
- **Footer**: "Email-to-Discord Bridge"
- **Color**: Discord blue (0x5865F2)
- **Timestamp**: Email received time

Attachments are listed in follow-up messages (if enabled).

## Development

```bash
# Install dependencies
npm install

# Run in development mode
npm run dev

# Run tests
npm test
```

## Production Deployment

```bash
# Build Docker image
docker build -t email-to-discord-bridge .

# Push to registry
docker push your-registry/email-to-discord-bridge

# Deploy with Docker Compose
docker-compose up -d

# View logs
docker-compose logs -f
```

## Docker Compose Production

```yaml
version: '3.8'

services:
  email-to-discord-bridge:
    image: email-to-discord-bridge:latest
    container_name: email-to-discord-bridge
    restart: unless-stopped
    environment:
      - IMAP_USER=${IMAP_USER}
      - IMAP_PASSWORD=${IMAP_PASSWORD}
      - DISCORD_WEBHOOK_URL=${DISCORD_WEBHOOK_URL}
    volumes:
      - ./config:/app/config
    networks:
      - bridge-network

networks:
  bridge-network:
    driver: bridge
```

## Troubleshooting

### Connection Issues

1. **IMAP Connection Failed**
   - Check your IMAP credentials
   - For Gmail, use App Password (not regular password)
   - Verify IMAP host and port
   - Check firewall rules

2. **No Emails Forwarded**
   - Check filter rules in config
   - Verify Discord webhook URL is correct
   - Check logs: `docker-compose logs -f`

3. **Rate Limit Errors**
   - The service has built-in retry logic
   - Wait before retrying manually
   - Check Discord webhook limits

### Logs

```bash
# View real-time logs
docker-compose logs -f

# View last 100 lines
docker-compose logs --tail=100
```

## Security

- 🔒 **Never commit credentials** to version control
- 🔒 **Use environment variables** or secrets management
- 🔒 **Use App Passwords** for Gmail (never regular passwords)
- 🔒 **Enable TLS** for IMAP connections
- 🔒 **Limit attachment size** to prevent abuse
- 🔒 **Use sender filters** to block spam

## License

MIT License - see LICENSE file for details

## Support

For issues and questions, please open an issue on GitHub.

---

Built with ❤️ by AVA
