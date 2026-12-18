# HAVOCSMP APP

Discord ticket bot for HAVOC SMP.

## Required environment variables

- `DISCORD_TOKEN` - bot token (keep secret)
- `CLIENT_ID` - Application ID from Discord Developer Portal
- `GUILD_ID` - your Discord server ID

## Optional environment variables

- `STAFF_ROLE_ID` - staff role allowed to view tickets
- `TICKET_CATEGORY_ID` - category where new ticket channels are created
- `LOG_CHANNEL_ID` - channel where ticket transcripts are sent

## Run

```bash
npm install
npm start
```

After the bot is online, run `/panel` in your Discord server as an administrator.
