const {
  Client,
  GatewayIntentBits,
  Partials,
  REST,
  Routes,
  SlashCommandBuilder,
  PermissionFlagsBits,
  ChannelType,
  EmbedBuilder,
  ActionRowBuilder,
  StringSelectMenuBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ButtonBuilder,
  ButtonStyle,
  AttachmentBuilder,
} = require("discord.js");

const TOKEN = process.env.DISCORD_TOKEN;
const CLIENT_ID = process.env.CLIENT_ID;
const GUILD_ID = process.env.GUILD_ID;
const STAFF_ROLE_ID = process.env.STAFF_ROLE_ID || "";
const LOG_CHANNEL_ID = process.env.LOG_CHANNEL_ID || "";
const TICKET_CATEGORY_ID = process.env.TICKET_CATEGORY_ID || "";

if (!TOKEN || !CLIENT_ID || !GUILD_ID) {
  console.error("Missing DISCORD_TOKEN, CLIENT_ID, or GUILD_ID environment variable.");
  process.exit(1);
}

const categories = {
  general: { label: "Obecný dotaz", description: "Otázky ke hře, příkazům, ekonomice", emoji: "❓" },
  account: { label: "Připojení a ověření", description: "Nejde se připojit, ověření, účet", emoji: "🔑" },
  bug: { label: "Bug / chyba", description: "Něco nefunguje nebo se objevila chyba", emoji: "🐛" },
  report: { label: "Nahlásit hráče", description: "Nahlášení porušení pravidel", emoji: "🚨" },
  appeal: { label: "Odvolání trestu", description: "Odvolání banu, mute nebo varování", emoji: "⚖️" },
};

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent],
  partials: [Partials.Channel],
});

const commands = [
  new SlashCommandBuilder()
    .setName("panel")
    .setDescription("Pošle HAVOC SMP panel podpory.")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
].map(command => command.toJSON());

async function registerCommands() {
  const rest = new REST({ version: "10" }).setToken(TOKEN);
  await rest.put(Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID), { body: commands });
  console.log("Slash command /panel registered.");
}

client.once("ready", () => {
  console.log(`HAVOCSMP APP is online as ${client.user.tag}`);
});

client.on("interactionCreate", async interaction => {
  try {
    if (interaction.isChatInputCommand() && interaction.commandName === "panel") {
      const embed = new EmbedBuilder()
        .setColor(0x9B59B6)
        .setTitle("🎫 Podpora HAVOC SMP")
        .setDescription(
          "Potřebuješ pomoc? Vyber níže kategorii a vyplň krátký formulář.\n\n" +
          "**Než založíš ticket:**\n" +
          "▪ Napiš svůj přesný nick ze hry.\n" +
          "▪ Popiš problém co nejpřesněji (co, kdy, kde).\n" +
          "▪ Důkazy můžeš poslat přímo do ticketu.\n\n" +
          "Odpovídáme co nejdřív! ⚡"
        )
        .setFooter({ text: "HAVOC SMP • havocsmp.eu" });

      const menu = new StringSelectMenuBuilder()
        .setCustomId("havoc_ticket_category")
        .setPlaceholder("Vyber, s čím potřebuješ pomoc...")
        .addOptions(Object.entries(categories).map(([value, item]) => ({
          label: item.label,
          description: item.description,
          value,
          emoji: item.emoji,
        })));

      await interaction.reply({
        embeds: [embed],
        components: [new ActionRowBuilder().addComponents(menu)],
      });
      return;
    }

    if (interaction.isStringSelectMenu() && interaction.customId === "havoc_ticket_category") {
      const categoryKey = interaction.values[0];
      const category = categories[categoryKey];
      const modal = new ModalBuilder()
        .setCustomId(`havoc_ticket_form:${categoryKey}`)
        .setTitle(category.label);

      const minecraftName = new TextInputBuilder()
        .setCustomId("minecraft_name")
        .setLabel("Tvůj Minecraft nick")
        .setStyle(TextInputStyle.Short)
        .setMaxLength(16)
        .setRequired(true)
        .setPlaceholder("Např. Steve123");

      const details = new TextInputBuilder()
        .setCustomId("details")
        .setLabel("Popiš svůj problém")
        .setStyle(TextInputStyle.Paragraph)
        .setMaxLength(1000)
        .setRequired(true)
        .setPlaceholder("Co se stalo? Kdy a kde?");

      modal.addComponents(
        new ActionRowBuilder().addComponents(minecraftName),
        new ActionRowBuilder().addComponents(details)
      );
      await interaction.showModal(modal);
      return;
    }

    if (interaction.isModalSubmit() && interaction.customId.startsWith("havoc_ticket_form:")) {
      await interaction.deferReply({ ephemeral: true });

      const categoryKey = interaction.customId.split(":")[1];
      const category = categories[categoryKey];
      const minecraftName = interaction.fields.getTextInputValue("minecraft_name");
      const details = interaction.fields.getTextInputValue("details");

      const existing = interaction.guild.channels.cache.find(channel =>
        channel.type === ChannelType.GuildText &&
        channel.topic === `havoc-ticket:${interaction.user.id}`
      );

      if (existing) {
        await interaction.editReply(`Už máš otevřený ticket: ${existing}`);
        return;
      }

      const safeName = interaction.user.username.toLowerCase().replace(/[^a-z0-9-]/g, "-").slice(0, 18);
      const permissionOverwrites = [
        { id: interaction.guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
        {
          id: interaction.user.id,
          allow: [
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.SendMessages,
            PermissionFlagsBits.ReadMessageHistory,
            PermissionFlagsBits.AttachFiles,
          ],
        },
        {
          id: client.user.id,
          allow: [
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.SendMessages,
            PermissionFlagsBits.ReadMessageHistory,
            PermissionFlagsBits.ManageChannels,
            PermissionFlagsBits.AttachFiles,
          ],
        },
      ];

      if (STAFF_ROLE_ID && interaction.guild.roles.cache.has(STAFF_ROLE_ID)) {
        permissionOverwrites.push({
          id: STAFF_ROLE_ID,
          allow: [
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.SendMessages,
            PermissionFlagsBits.ReadMessageHistory,
            PermissionFlagsBits.AttachFiles,
          ],
        });
      }

      const channelOptions = {
        name: `ticket-${safeName}`,
        type: ChannelType.GuildText,
        topic: `havoc-ticket:${interaction.user.id}`,
        permissionOverwrites,
        reason: `HAVOC SMP ticket opened by ${interaction.user.tag}`,
      };

      if (TICKET_CATEGORY_ID && interaction.guild.channels.cache.has(TICKET_CATEGORY_ID)) {
        channelOptions.parent = TICKET_CATEGORY_ID;
      }

      const ticketChannel = await interaction.guild.channels.create(channelOptions);

      const ticketEmbed = new EmbedBuilder()
        .setColor(0x9B59B6)
        .setTitle(`${category.emoji} ${category.label}`)
        .setDescription(
          `Ahoj ${interaction.user}, tým podpory se ti brzy ozve.\n\n` +
          `**Minecraft nick:** ${minecraftName}\n` +
          `**Popis:**\n${details}`
        )
        .setFooter({ text: "HAVOC SMP Support" });

      const closeButton = new ButtonBuilder()
        .setCustomId("havoc_ticket_close")
        .setLabel("Zavřít ticket")
        .setEmoji("🔒")
        .setStyle(ButtonStyle.Danger);

      await ticketChannel.send({
        content: STAFF_ROLE_ID ? `<@&${STAFF_ROLE_ID}> • ${interaction.user}` : `${interaction.user}`,
        embeds: [ticketEmbed],
        components: [new ActionRowBuilder().addComponents(closeButton)],
      });

      await interaction.editReply(`Ticket byl vytvořen: ${ticketChannel}`);
      return;
    }

    if (interaction.isButton() && interaction.customId === "havoc_ticket_close") {
      const channel = interaction.channel;
      const isStaff = interaction.memberPermissions?.has(PermissionFlagsBits.ManageChannels) ||
        (STAFF_ROLE_ID && interaction.member.roles?.cache?.has(STAFF_ROLE_ID));
      const isTicketOwner = channel.topic === `havoc-ticket:${interaction.user.id}`;

      if (!isStaff && !isTicketOwner) {
        await interaction.reply({ content: "Tento ticket může zavřít pouze jeho autor nebo tým podpory.", ephemeral: true });
        return;
      }

      await interaction.reply({ content: "🔒 Ticket se zavírá. Přepis bude případně odeslán do logovacího kanálu." });

      const messages = await channel.messages.fetch({ limit: 100 });
      const transcript = [...messages.values()]
        .sort((a, b) => a.createdTimestamp - b.createdTimestamp)
        .map(message => {
          const content = message.content || "";
          const attachments = [...message.attachments.values()].map(file => file.url).join(" ");
          return `[${new Date(message.createdTimestamp).toISOString()}] ${message.author.tag}: ${content} ${attachments}`.trim();
        })
        .join("\n");

      if (LOG_CHANNEL_ID) {
        const logChannel = await interaction.guild.channels.fetch(LOG_CHANNEL_ID).catch(() => null);
        if (logChannel && logChannel.isTextBased()) {
          const file = new AttachmentBuilder(Buffer.from(transcript || "Ticket byl prázdný.", "utf8"), {
            name: `${channel.name}-transcript.txt`,
          });
          await logChannel.send({
            content: `🔒 Ticket **${channel.name}** zavřel ${interaction.user.tag}.`,
            files: [file],
          });
        }
      }

      await channel.permissionOverwrites.edit(channel.topic?.replace("havoc-ticket:", ""), {
        SendMessages: false,
      }).catch(() => {});
      await channel.setName(`closed-${channel.name}`.slice(0, 100)).catch(() => {});
      return;
    }
  } catch (error) {
    console.error(error);
    const message = "Něco se nepovedlo. Zkontroluj oprávnění bota a Railway Logs.";
    if (interaction.deferred || interaction.replied) {
      await interaction.followUp({ content: message, ephemeral: true }).catch(() => {});
    } else {
      await interaction.reply({ content: message, ephemeral: true }).catch(() => {});
    }
  }
});

(async () => {
  try {
    await registerCommands();
    await client.login(TOKEN);
  } catch (error) {
    console.error("Bot startup failed:", error);
    process.exit(1);
  }
})();
