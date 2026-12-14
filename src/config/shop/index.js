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
  ButtonBuilder,
  ButtonStyle,
  AttachmentBuilder
} = require('discord.js');

const fs = require('fs');
const path = require('path');

// ========== CONFIGURATION ==========

const TOKEN = 'YOUR_BOT_TOKEN';
const CLIENT_ID = 'YOUR_CLIENT_ID';
const GUILD_ID = 'YOUR_SERVER_ID';

const DATA_FILE = path.join(__dirname, 'hollowas-data.json');

const DEFAULTS = {
  ticketCategories: [
    {
      name: 'General Support',
      description: 'Get help from our team',
      emoji: '🎫'
    },
    {
      name: 'Team Apply',
      description: 'Apply to join the team',
      emoji: '📝'
    },
    {
      name: 'Ally Request',
      description: 'Request an alliance',
      emoji: '🤝'
    }
  ],

  ticketParentCategoryId: null,
  ticketStaffRoleId: null,
  welcomeChannelId: null,
  goodbyeChannelId: null,
  logChannelId: null,

  automodEnabled: true,
  blockedWords: [],
  antiInvite: true,
  antiSpam: true,

  antiNukeEnabled: true,
  antiNukeThreshold: 4,
  antiNukeWindowMs: 10000,

  spamLimit: 6,
  spamWindowMs: 7000
};

// ========== DATABASE ==========

let data = {};

if (fs.existsSync(DATA_FILE)) {
  data = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
}

function saveData() {
  fs.writeFileSync(
    DATA_FILE,
    JSON.stringify(data, null, 2)
  );
}

function cfg(guildId) {
  if (!data[guildId]) {
    data[guildId] = structuredClone(DEFAULTS);
    saveData();
  }

  return data[guildId];
}

// ========== CLIENT ==========

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildModeration
  ],
  partials: [
    Partials.Message,
    Partials.Channel,
    Partials.GuildMember
  ]
});

// ========== HELPERS ==========

function isOwner(interaction) {
  return interaction.guild.ownerId === interaction.user.id;
}

function canManage(interaction) {
  return interaction.memberPermissions.has(
    PermissionFlagsBits.ManageGuild
  ) || isOwner(interaction);
}

function makeEmbed(title, description, color = 0x5865F2) {
  return new EmbedBuilder()
    .setColor(color)
    .setTitle(title)
    .setDescription(description)
    .setTimestamp();
}

async function sendLog(guild, embed) {
  const id = cfg(guild.id).logChannelId;

  if (!id) return;

  const channel = guild.channels.cache.get(id);

  if (channel) {
    channel.send({ embeds: [embed] }).catch(() => {});
  }
}

// ========== SLASH COMMANDS ==========

const commands = [

  new SlashCommandBuilder()
    .setName('help')
    .setDescription('Show all bot commands'),

  new SlashCommandBuilder()
    .setName('ticket-panel')
    .setDescription('Create ticket panel'),

  new SlashCommandBuilder()
    .setName('ticket-category')
    .setDescription('Manage ticket categories')

    .addSubcommand(s =>
      s.setName('add')
        .setDescription('Add category')
        .addStringOption(o =>
          o.setName('name')
            .setDescription('Category name')
            .setRequired(true))
        .addStringOption(o =>
          o.setName('description')
            .setDescription('Description')
            .setRequired(true))
        .addStringOption(o =>
          o.setName('emoji')
            .setDescription('Emoji')
            .setRequired(false))
    )

    .addSubcommand(s =>
      s.setName('remove')
        .setDescription('Remove category')
        .addStringOption(o =>
          o.setName('name')
            .setDescription('Category name')
            .setRequired(true))
    )

    .addSubcommand(s =>
      s.setName('list')
        .setDescription('List categories')
    ),

  new SlashCommandBuilder()
    .setName('ticket-settings')
    .setDescription('Configure tickets')

    .addSubcommand(s =>
      s.setName('staff')
        .setDescription('Set ticket staff role')
        .addRoleOption(o =>
          o.setName('role')
            .setDescription('Staff role')
            .setRequired(true))
    )

    .addSubcommand(s =>
      s.setName('parent')
        .setDescription('Set ticket category')
        .addChannelOption(o =>
          o.setName('category')
            .setDescription('Parent category')
            .addChannelTypes(ChannelType.GuildCategory)
            .setRequired(true))
    ),

  new SlashCommandBuilder()
    .setName('ticket-close')
    .setDescription('Close current ticket'),

  new SlashCommandBuilder()
    .setName('ticket-add')
    .setDescription('Add member to ticket')
    .addUserOption(o =>
      o.setName('member')
        .setDescription('Member')
        .setRequired(true)),

  new SlashCommandBuilder()
    .setName('ticket-remove')
    .setDescription('Remove member from ticket')
    .addUserOption(o =>
      o.setName('member')
        .setDescription('Member')
        .setRequired(true)),

  new SlashCommandBuilder()
    .setName('set-channel')
    .setDescription('Configure channels')
    .addStringOption(o =>
      o.setName('type')
        .setDescription('Channel type')
        .setRequired(true)
        .addChoices(
          { name: 'Welcome', value: 'welcome' },
          { name: 'Goodbye', value: 'goodbye' },
          { name: 'Logs', value: 'logs' }
        ))
    .addChannelOption(o =>
      o.setName('channel')
        .setDescription('Select channel')
        .addChannelTypes(ChannelType.GuildText)
        .setRequired(true)),

  new SlashCommandBuilder()
    .setName('automod')
    .setDescription('Configure AutoMod')
    .addBooleanOption(o =>
      o.setName('enabled')
        .setDescription('Enable or disable')
        .setRequired(true)),

  new SlashCommandBuilder()
    .setName('anti-nuke')
    .setDescription('Configure anti-nuke')
    .addBooleanOption(o =>
      o.setName('enabled')
        .setDescription('Enable or disable')
        .setRequired(true)),

  new SlashCommandBuilder()
    .setName('say-embed')
    .setDescription('Send custom embed')
    .addStringOption(o =>
      o.setName('title')
        .setDescription('Title')
        .setRequired(true))
    .addStringOption(o =>
      o.setName('description')
        .setDescription('Description')
        .setRequired(true)),

].map(command => command.toJSON());

// ========== REGISTER COMMANDS ==========

client.once('ready', async () => {
  console.log(`HollowAS online: ${client.user.tag}`);

  const rest = new REST({ version: '10' }).setToken(TOKEN);

  await rest.put(
    Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID),
    { body: commands }
  );

  console.log('HollowAS commands registered!');
});// ========== TICKET SYSTEM ==========

function isTicket(channel) {
  return channel?.topic?.startsWith('hollowas-ticket') || false;
}

function ticketOwner(channel) {
  return channel.topic.match(/owner=(\d+)/)?.[1];
}

function ticketPanel(settings) {
  const embed = makeEmbed(
    '🎫 HollowAS Support',
    'Select a category below to create a private ticket.\n\n' +
    settings.ticketCategories.map(c =>
      `${c.emoji} **${c.name}** — ${c.description}`
    ).join('\n')
  );

  const menu = new StringSelectMenuBuilder()
    .setCustomId('ticket_open')
    .setPlaceholder('Select a ticket category')
    .addOptions(
      settings.ticketCategories.slice(0, 25).map((c, i) => ({
        label: c.name.slice(0, 100),
        description: c.description.slice(0, 100),
        value: String(i),
        emoji: c.emoji || '🎫'
      }))
    );

  return {
    embeds: [embed],
    components: [
      new ActionRowBuilder().addComponents(menu)
    ]
  };
}

async function createTicket(interaction, category) {
  const guild = interaction.guild;
  const settings = cfg(guild.id);

  const existing = guild.channels.cache.find(channel =>
    isTicket(channel) &&
    ticketOwner(channel) === interaction.user.id
  );

  if (existing) {
    return interaction.reply({
      content: `You already have a ticket: ${existing}`,
      ephemeral: true
    });
  }

  const overwrites = [
    {
      id: guild.roles.everyone.id,
      deny: [PermissionFlagsBits.ViewChannel]
    },
    {
      id: interaction.user.id,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ReadMessageHistory,
        PermissionFlagsBits.AttachFiles
      ]
    },
    {
      id: client.user.id,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ManageChannels,
        PermissionFlagsBits.ReadMessageHistory
      ]
    }
  ];

  if (settings.ticketStaffRoleId) {
    overwrites.push({
      id: settings.ticketStaffRoleId,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.ReadMessageHistory
      ]
    });
  }

  const channel = await guild.channels.create({
    name: `ticket-${interaction.user.username}`
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, ''),
    type: ChannelType.GuildText,
    topic: `hollowas-ticket owner=${interaction.user.id} category=${category.name}`,
    parent: settings.ticketParentCategoryId || undefined,
    permissionOverwrites: overwrites
  });

  const embed = makeEmbed(
    '🎫 Ticket Created',
    `Welcome ${interaction.user}!\n\nCategory: **${category.name}**\n\nPlease explain your issue. Our staff will help you soon.`,
    0x57F287
  );

  const closeButton = new ButtonBuilder()
    .setCustomId('ticket_close')
    .setLabel('Close Ticket')
    .setEmoji('🔒')
    .setStyle(ButtonStyle.Danger);

  await channel.send({
    content: settings.ticketStaffRoleId
      ? `<@&${settings.ticketStaffRoleId}>`
      : '',
    embeds: [embed],
    components: [
      new ActionRowBuilder().addComponents(closeButton)
    ]
  });

  await interaction.reply({
    content: `Ticket created: ${channel}`,
    ephemeral: true
  });
}

// ========== TICKET INTERACTIONS ==========

client.on('interactionCreate', async interaction => {

  if (interaction.isStringSelectMenu() &&
      interaction.customId === 'ticket_open') {

    const settings = cfg(interaction.guild.id);
    const category = settings.ticketCategories[
      Number(interaction.values[0])
    ];

    if (!category) {
      return interaction.reply({
        content: 'Category not found.',
        ephemeral: true
      });
    }

    return createTicket(interaction, category);
  }

  if (interaction.isButton() &&
      interaction.customId === 'ticket_close') {

    const channel = interaction.channel;

    if (!isTicket(channel)) {
      return interaction.reply({
        content: 'This is not a ticket.',
        ephemeral: true
      });
    }

    const owner = ticketOwner(channel);
    const settings = cfg(interaction.guild.id);

    const staff =
      interaction.memberPermissions.has(
        PermissionFlagsBits.ManageChannels
      ) ||
      (settings.ticketStaffRoleId &&
       interaction.member.roles.cache.has(settings.ticketStaffRoleId));

    if (interaction.user.id !== owner &&
        !staff &&
        !isOwner(interaction)) {

      return interaction.reply({
        content: 'You cannot close this ticket.',
        ephemeral: true
      });
    }

    await interaction.reply({
      content: 'Ticket will close in 5 seconds.'
    });

    const messages = await channel.messages.fetch({
      limit: 100
    }).catch(() => null);

    let transcript = 'HollowAS Ticket Transcript\n\n';

    if (messages) {
      transcript += [...messages.values()]
        .reverse()
        .map(m =>
          `${m.author.tag}: ${m.content || '[Attachment/Embed]'}`
        )
        .join('\n');
    }

    const attachment = new AttachmentBuilder(
      Buffer.from(transcript),
      { name: 'ticket-transcript.txt' }
    );

    await sendLog(
      interaction.guild,
      makeEmbed(
        'Ticket Closed',
        `Ticket: ${channel.name}\nClosed by: ${interaction.user.tag}`,
        0xED4245
      )
    );

    if (settings.logChannelId) {
      const log = interaction.guild.channels.cache.get(
        settings.logChannelId
      );

      if (log) {
        await log.send({
          files: [attachment]
        }).catch(() => {});
      }
    }

    setTimeout(() => {
      channel.delete().catch(() => {});
    }, 5000);
  }
});

// ========== AUTOMOD ==========

const spamTracker = new Map();

client.on('messageCreate', async message => {

  if (!message.guild || message.author.bot) return;

  const settings = cfg(message.guild.id);

  if (!settings.automodEnabled) return;

  let reason = null;
  const content = message.content.toLowerCase();

  if (settings.blockedWords.some(word =>
    word && content.includes(word.toLowerCase())
  )) {
    reason = 'Blocked word';
  }

  if (!reason && settings.antiInvite &&
      /discord\.gg\/|discord\.com\/invite\//i.test(content)) {
    reason = 'Discord invite link';
  }

  if (!reason && settings.antiSpam) {

    const key = `${message.guild.id}-${message.author.id}`;
    const now = Date.now();

    const timestamps = (spamTracker.get(key) || [])
      .filter(t => now - t < settings.spamWindowMs);

    timestamps.push(now);
    spamTracker.set(key, timestamps);

    if (timestamps.length >= settings.spamLimit) {
      reason = 'Spam detected';
    }
  }

  if (!reason && message.mentions.users.size >= 6) {
    reason = 'Mass mentions';
  }

  if (reason) {

    await message.delete().catch(() => {});

    const notice = await message.channel.send({
      content: `${message.author} Your message was removed: **${reason}**`
    }).catch(() => null);

    if (notice) {
      setTimeout(() => {
        notice.delete().catch(() => {});
      }, 5000);
    }

    await sendLog(
      message.guild,
      makeEmbed(
        '🛡️ AutoMod Action',
        `Member: ${message.author.tag}\nReason: ${reason}`,
        0xED4245
      )
    );
  }
});

// ========== ANTI-NUKE ==========

const nukeTracker = new Map();

async function checkAntiNuke(guild, actionType) {

  const settings = cfg(guild.id);

  if (!settings.antiNukeEnabled) return;

  try {

    await new Promise(resolve => setTimeout(resolve, 1200));

    const logs = await guild.fetchAuditLogs({
      type: actionType,
      limit: 1
    });

    const entry = logs.entries.first();

    if (!entry || !entry.executor) return;

    if (entry.executor.id === client.user.id) return;

    const key = `${guild.id}-${entry.executor.id}-${actionType}`;

    const now = Date.now();

    const timestamps = (nukeTracker.get(key) || [])
      .filter(t => now - t < settings.antiNukeWindowMs);

    timestamps.push(now);
    nukeTracker.set(key, timestamps);

    if (timestamps.length >= settings.antiNukeThreshold) {

      await sendLog(
        guild,
        makeEmbed(
          '🚨 ANTI-NUKE ALERT',
          `Executor: ${entry.executor.tag}\n` +
          `Action: ${actionType}\n` +
          `Actions detected: ${timestamps.length}\n\n` +
          `Please review the audit logs and secure the server.`,
          0xED4245
        )
      );

      nukeTracker.set(key, []);
    }

  } catch (error) {
    console.log('Anti-Nuke:', error.message);
  }
}

client.on('channelDelete', channel => {
  if (channel.guild) checkAntiNuke(channel.guild, 12);
});

client.on('roleDelete', role => {
  checkAntiNuke(role.guild, 32);
});

client.on('guildBanAdd', ban => {
  checkAntiNuke(ban.guild, 22);
});

client.on('guildMemberRemove', member => {
  checkAntiNuke(member.guild, 20);
});// ========== WELCOME SYSTEM ==========

client.on('guildMemberAdd', async member => {

  const settings = cfg(member.guild.id);

  if (!settings.welcomeChannelId) return;

  const channel = member.guild.channels.cache.get(
    settings.welcomeChannelId
  );

  if (!channel) return;

  const embed = makeEmbed(
    '👋 Welcome to HollowAS!',
    `Welcome ${member}!\n\n` +
    `We are glad to have you here.\n` +
    `You are member **#${member.guild.memberCount}**.`,
    0x57F287
  );

  embed.setThumbnail(member.user.displayAvatarURL());

  embed.setFooter({
    text: 'HollowAS Community'
  });

  channel.send({
    embeds: [embed]
  }).catch(() => {});
});

// ========== GOODBYE SYSTEM ==========

client.on('guildMemberRemove', async member => {

  const settings = cfg(member.guild.id);

  if (!settings.goodbyeChannelId) return;

  const channel = member.guild.channels.cache.get(
    settings.goodbyeChannelId
  );

  if (!channel) return;

  const embed = makeEmbed(
    'Goodbye!',
    `**${member.user.tag}** has left HollowAS.\n\n` +
    `We hope to see you again!`,
    0xED4245
  );

  channel.send({
    embeds: [embed]
  }).catch(() => {});
});

// ========== MESSAGE LOGS ==========

client.on('messageDelete', async message => {

  if (!message.guild || message.author?.bot) return;

  const embed = makeEmbed(
    '🗑️ Message Deleted',
    `**User:** ${message.author?.tag || 'Unknown'}\n` +
    `**Channel:** ${message.channel}\n` +
    `**Message:** ${message.content || 'No text content'}`,
    0xED4245
  );

  sendLog(message.guild, embed);
});

client.on('messageUpdate', async (oldMessage, newMessage) => {

  if (!newMessage.guild || newMessage.author?.bot) return;

  if (oldMessage.content === newMessage.content) return;

  const embed = makeEmbed(
    '✏️ Message Edited',
    `**User:** ${newMessage.author.tag}\n` +
    `**Channel:** ${newMessage.channel}\n\n` +
    `**Before:** ${oldMessage.content || 'Unknown'}\n` +
    `**After:** ${newMessage.content || 'Unknown'}`,
    0xFEE75C
  );

  sendLog(newMessage.guild, embed);
});

// ========== MODERATION COMMANDS ==========

client.on('interactionCreate', async interaction => {

  if (!interaction.isChatInputCommand()) return;

  const guild = interaction.guild;

  if (!guild) return;

  const command = interaction.commandName;

  try {

    // HELP

    if (command === 'help') {

      const embed = makeEmbed(
        'HollowAS Commands',
        `
**Ticket System**
/ticket-panel
/ticket-category add
/ticket-category remove
/ticket-category list
/ticket-settings

**Security**
/automod
/anti-nuke

**Configuration**
/set-channel
/say-embed

**Moderation**
/ban
/kick
/timeout
/warn
/purge
        `
      );

      return interaction.reply({
        embeds: [embed],
        ephemeral: true
      });
    }

    // TICKET CATEGORY

    if (command === 'ticket-category') {

      if (!canManage(interaction)) {
        return interaction.reply({
          content: 'Manage Server permission required.',
          ephemeral: true
        });
      }

      const settings = cfg(guild.id);
      const sub = interaction.options.getSubcommand();

      if (sub === 'add') {

        const name = interaction.options.getString('name');
        const description = interaction.options.getString('description');
        const emoji = interaction.options.getString('emoji') || '🎫';

        if (settings.ticketCategories.length >= 25) {
          return interaction.reply({
            content: 'Maximum 25 categories per dropdown panel.',
            ephemeral: true
          });
        }

        settings.ticketCategories.push({
          name,
          description,
          emoji
        });

        saveData();

        return interaction.reply({
          content: `Added category: **${name}**`,
          ephemeral: true
        });
      }

      if (sub === 'remove') {

        const name = interaction.options.getString('name');

        settings.ticketCategories =
          settings.ticketCategories.filter(
            c => c.name.toLowerCase() !== name.toLowerCase()
          );

        saveData();

        return interaction.reply({
          content: `Removed category: ${name}`,
          ephemeral: true
        });
      }

      if (sub === 'list') {

        return interaction.reply({
          content: settings.ticketCategories.map(
            c => `${c.emoji} ${c.name}`
          ).join('\n') || 'No categories found.',
          ephemeral: true
        });
      }
    }

    // TICKET PANEL

    if (command === 'ticket-panel') {

      if (!canManage(interaction)) {
        return interaction.reply({
          content: 'Manage Server permission required.',
          ephemeral: true
        });
      }

      const settings = cfg(guild.id);

      if (!settings.ticketCategories.length) {
        return interaction.reply({
          content: 'Add a category first.',
          ephemeral: true
        });
      }

      await interaction.channel.send(
        ticketPanel(settings)
      );

      return interaction.reply({
        content: 'Ticket panel created!',
        ephemeral: true
      });
    }

    // TICKET SETTINGS

    if (command === 'ticket-settings') {

      if (!canManage(interaction)) {
        return interaction.reply({
          content: 'Manage Server permission required.',
          ephemeral: true
        });
      }

      const settings = cfg(guild.id);
      const sub = interaction.options.getSubcommand();

      if (sub === 'staff') {
        settings.ticketStaffRoleId =
          interaction.options.getRole('role').id;
      }

      if (sub === 'parent') {
        settings.ticketParentCategoryId =
          interaction.options.getChannel('category').id;
      }

      saveData();

      return interaction.reply({
        content: 'Ticket settings saved!',
        ephemeral: true
      });
    }

    // SET CHANNEL

    if (command === 'set-channel') {

      if (!canManage(interaction)) {
        return interaction.reply({
          content: 'Manage Server permission required.',
          ephemeral: true
        });
      }

      const settings = cfg(guild.id);
      const type = interaction.options.getString('type');
      const channel = interaction.options.getChannel('channel');

      if (type === 'welcome') settings.welcomeChannelId = channel.id;
      if (type === 'goodbye') settings.goodbyeChannelId = channel.id;
      if (type === 'logs') settings.logChannelId = channel.id;

      saveData();

      return interaction.reply({
        content: `${type} channel configured: ${channel}`,
        ephemeral: true
      });
    }

    // AUTOMOD TOGGLE

    if (command === 'automod') {

      if (!canManage(interaction)) {
        return interaction.reply({
          content: 'Manage Server permission required.',
          ephemeral: true
        });
      }

      const enabled = interaction.options.getBoolean('enabled');

      cfg(guild.id).automodEnabled = enabled;
      saveData();

      return interaction.reply({
        content: `AutoMod ${enabled ? 'enabled' : 'disabled'}!`,
        ephemeral: true
      });
    }

    // ANTI-NUKE TOGGLE

    if (command === 'anti-nuke') {

      if (!canManage(interaction)) {
        return interaction.reply({
          content: 'Manage Server permission required.',
          ephemeral: true
        });
      }

      const enabled = interaction.options.getBoolean('enabled');

      cfg(guild.id).antiNukeEnabled = enabled;
      saveData();

      return interaction.reply({
        content: `Anti-Nuke alerts ${enabled ? 'enabled' : 'disabled'}!`,
        ephemeral: true
      });
    }

    // EMBED

    if (command === 'say-embed') {

      if (!canManage(interaction)) {
        return interaction.reply({
          content: 'Manage Server permission required.',
          ephemeral: true
        });
      }

      const title = interaction.options.getString('title');
      const description = interaction.options.getString('description');

      const embed = makeEmbed(
        title,
        description,
        0x5865F2
      );

      await interaction.channel.send({
        embeds: [embed]
      });

      return interaction.reply({
        content: 'Embed sent!',
        ephemeral: true
      });
    }

  } catch (error) {

    console.error(error);

    if (!interaction.replied) {
      interaction.reply({
        content: 'An error occurred. Check console.',
        ephemeral: true
      }).catch(() => {});
    }
  }

});

// ========== BOT LOGIN ==========

if (
  TOKEN === 'YOUR_BOT_TOKEN' ||
  CLIENT_ID === 'YOUR_CLIENT_ID' ||
  GUILD_ID === 'YOUR_SERVER_ID'
) {
  console.log('Please configure TOKEN, CLIENT_ID and GUILD_ID.');
} else {
  client.login(TOKEN);
}
