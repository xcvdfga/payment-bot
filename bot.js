require('dotenv').config();

const {
  Client, GatewayIntentBits, REST, Routes,
  SlashCommandBuilder, EmbedBuilder,
  ActionRowBuilder, ButtonBuilder, ButtonStyle,
} = require('discord.js');

// ============================================================
//  CONFIG — token is loaded from .env file (keep that file private!)
// ============================================================
const TOKEN     = process.env.TOKEN;
const CLIENT_ID = '1501003541597388993';
const GUILD_ID  = '1392159332795285625';
// ============================================================

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
});

const PAYMENTS = {
  julian: {
    name: 'Julian',
    color: 0x5865F2,
    methods: [
      { id: 'julian_paypal',  emoji: '💳', label: 'PayPal (F&F ONLY)',  type: 'link', value: 'https://paypal.me/uldgoku' },
      { id: 'julian_apple',   emoji: '🍎', label: 'Apple Pay',          type: 'info', value: '+1 (551) 316-9500' },
      { id: 'julian_ltc',     emoji: '🪙', label: 'Litecoin (LTC)',     type: 'info', value: 'LciDjWUghbFEVvuJo25tcbR2Aj9iU89yvS' },
      { id: 'julian_ppgift',  emoji: '🎁', label: 'PayPal Gift Card',   type: 'link', value: 'https://www.g2a.com/search?query=paypal' },
      { id: 'julian_crypto',  emoji: '🎁', label: 'Crypto Gift Card',   type: 'link', value: 'https://www.g2a.com/gift-me-crypto-gift-card-ltc-50-usd-giftmecrypto-key-global-i10000511636031?suid=cb908f53-e328-4e04-b804-7ad1337034d5' },
    ],
  },
  arch: {
    name: 'Arch',
    color: 0xED4245,
    methods: [
      { id: 'arch_paypal', emoji: '💳', label: 'PayPal (F&F ONLY)', type: 'info', value: '@ArchAckerman' },
    ],
  },
  delayegypt: {
    name: 'Delayegypt',
    color: 0x57F287,
    methods: [
      { id: 'delay_cashapp', emoji: '💵', label: 'Cash App (Preferred)', type: 'link', value: 'https://cash.app/$Delayegypt' },
      { id: 'delay_paypal',  emoji: '💳', label: 'PayPal (F&F ONLY)',    type: 'link', value: 'https://paypal.me/PishoyTawadros1' },
      { id: 'delay_apple',   emoji: '🍎', label: 'Apple Pay',            type: 'info', value: '6159437376' },
      { id: 'delay_ppgift',  emoji: '🎁', label: 'PayPal Gift Card',     type: 'link', value: 'https://www.g2a.com/search?query=paypal' },
    ],
  },
};

const BUTTON_MAP = {};
for (const member of Object.values(PAYMENTS)) {
  for (const method of member.methods) {
    BUTTON_MAP[method.id] = method;
  }
}

function buildRows(methods) {
  const rows = [];
  for (let i = 0; i < methods.length; i += 5) {
    const chunk = methods.slice(i, i + 5);
    const row = new ActionRowBuilder().addComponents(
      chunk.map(m => {
        if (m.type === 'link') {
          return new ButtonBuilder()
            .setLabel(`${m.emoji}  ${m.label}`)
            .setStyle(ButtonStyle.Link)
            .setURL(m.value);
        }
        return new ButtonBuilder()
          .setCustomId(m.id)
          .setLabel(`${m.emoji}  ${m.label}`)
          .setStyle(ButtonStyle.Secondary);
      })
    );
    rows.push(row);
  }
  return rows;
}

const TICKET_WARNING = `**PLEASE KEEP IN MIND, ALL PAYPAL TRANSACTIONS MUST BE DONE IN FNF (FRIENDS AND FAMILY) AND NOT GOODS AND SERVICES. IF IT IS SENT IN GOODS AND SERVICES YOU WILL NOT GET A REFUND!**

Please use these commands to view the payment methods:

\`/payment Julian\` — Shows Julian's payment methods.
\`/payment Arch\` — Shows Arch's payment methods.
\`/payment Delayegypt\` — Shows Delayegypt's payment methods.`;

const commands = [
  new SlashCommandBuilder()
    .setName('payment')
    .setDescription('View payment methods for a team member')
    .addStringOption(opt =>
      opt
        .setName('member')
        .setDescription('Which member?')
        .setRequired(true)
        .addChoices(
          { name: 'Julian',     value: 'julian'     },
          { name: 'Arch',       value: 'arch'       },
          { name: 'Delayegypt', value: 'delayegypt' },
        )
    ),
].map(cmd => cmd.toJSON());

client.once('ready', async () => {
  console.log(`✅ Logged in as ${client.user.tag}`);
  const rest = new REST({ version: '10' }).setToken(TOKEN);
  try {
    if (GUILD_ID) {
      await rest.put(Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID), { body: commands });
      console.log('✅ Slash commands registered (guild — instant)');
    } else {
      await rest.put(Routes.applicationCommands(CLIENT_ID), { body: commands });
      console.log('✅ Slash commands registered (global — up to 1 hr)');
    }
  } catch (err) {
    console.error('❌ Failed to register commands:', err);
  }
});

client.on('interactionCreate', async interaction => {
  if (interaction.isChatInputCommand() && interaction.commandName === 'payment') {
    const key  = interaction.options.getString('member');
    const data = PAYMENTS[key];

    if (!data) {
      return interaction.reply({ content: '❌ Unknown member.', ephemeral: true });
    }

    const embed = new EmbedBuilder()
      .setTitle(`💰 ${data.name}'s Payment Methods`)
      .setDescription('**The names are clickable — tap one to see the details.**')
      .setColor(data.color)
      .setFooter({ text: '⚠️ PayPal must be sent as Friends & Family (F&F) only!' })
      .setTimestamp();

    const rows = buildRows(data.methods);
    return interaction.reply({ embeds: [embed], components: rows, ephemeral: true });
  }

  if (interaction.isButton()) {
    const method = BUTTON_MAP[interaction.customId];
    if (!method) return;

    return interaction.reply({
      content: `**${method.emoji} ${method.label}**\n\`\`\`${method.value}\`\`\`\n*Click the value above to copy it!*`,
      ephemeral: true,
    });
  }
});

const sentTicketWarning = new Set();

client.on('messageCreate', async message => {
  if (!message.author.bot) return;

  const channelName = message.channel.name?.toLowerCase() ?? '';
  if (!channelName.includes('ticket')) return;
  if (sentTicketWarning.has(message.channel.id)) return;

  sentTicketWarning.add(message.channel.id);

  try {
    await message.channel.send(TICKET_WARNING);
  } catch (err) {
    console.error(`❌ Could not send ticket warning in #${message.channel.name}:`, err);
  }
});

client.login(TOKEN);
