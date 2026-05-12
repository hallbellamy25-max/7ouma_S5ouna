require("dotenv").config();
const {
  Client,
  GatewayIntentBits,
  AuditLogEvent,
  EmbedBuilder,
  ChannelType,
  PermissionFlagsBits,
  REST,
  Routes,
  SlashCommandBuilder,
  Collection,
} = require("discord.js");
const { joinVoiceChannel, getVoiceConnection } = require("@discordjs/voice");

const PREFIX = "!";
const OWNER_ID = "1444686375034028153";

// ─── Owner Check ──────────────────────────────────────────────────────────────

function isOwner(id) {
  return id === OWNER_ID;
}

const ownerOnlyEmbed = () =>
  new EmbedBuilder()
    .setColor(0xef4444)
    .setDescription("🔒 This bot is private. Only the owner can use it.");

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildModeration,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.MessageContent,
  ],
});

// ─── Slash Command Definitions ────────────────────────────────────────────────

const slashCommands = [
  new SlashCommandBuilder()
    .setName("kick")
    .setDescription("Kick a member from the server")
    .addUserOption((o) =>
      o.setName("user").setDescription("User to kick (mention)").setRequired(false)
    )
    .addStringOption((o) =>
      o.setName("userid").setDescription("User ID to kick (if not mentioning)").setRequired(false)
    )
    .addStringOption((o) =>
      o.setName("reason").setDescription("Reason for kick").setRequired(false)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers),

  new SlashCommandBuilder()
    .setName("ban")
    .setDescription("Ban a member from the server")
    .addUserOption((o) =>
      o.setName("user").setDescription("User to ban (mention)").setRequired(false)
    )
    .addStringOption((o) =>
      o.setName("userid").setDescription("User ID to ban (if not mentioning)").setRequired(false)
    )
    .addStringOption((o) =>
      o.setName("reason").setDescription("Reason for ban").setRequired(false)
    )
    .addIntegerOption((o) =>
      o
        .setName("days")
        .setDescription("Days of messages to delete (0–7)")
        .setMinValue(0)
        .setMaxValue(7)
        .setRequired(false)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers),

  new SlashCommandBuilder()
    .setName("unban")
    .setDescription("Unban a user by ID")
    .addStringOption((o) =>
      o.setName("userid").setDescription("User ID to unban").setRequired(true)
    )
    .addStringOption((o) =>
      o.setName("reason").setDescription("Reason for unban").setRequired(false)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers),

  new SlashCommandBuilder()
    .setName("mute")
    .setDescription("Timeout (mute) a member")
    .addUserOption((o) =>
      o.setName("user").setDescription("User to mute (mention)").setRequired(false)
    )
    .addStringOption((o) =>
      o.setName("userid").setDescription("User ID to mute (if not mentioning)").setRequired(false)
    )
    .addIntegerOption((o) =>
      o
        .setName("duration")
        .setDescription("Duration in minutes")
        .setMinValue(1)
        .setMaxValue(40320)
        .setRequired(true)
    )
    .addStringOption((o) =>
      o.setName("reason").setDescription("Reason for mute").setRequired(false)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),

  new SlashCommandBuilder()
    .setName("unmute")
    .setDescription("Remove timeout from a member")
    .addUserOption((o) =>
      o.setName("user").setDescription("User to unmute (mention)").setRequired(false)
    )
    .addStringOption((o) =>
      o.setName("userid").setDescription("User ID to unmute (if not mentioning)").setRequired(false)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),

  new SlashCommandBuilder()
    .setName("warn")
    .setDescription("Warn a member")
    .addUserOption((o) =>
      o.setName("user").setDescription("User to warn (mention)").setRequired(false)
    )
    .addStringOption((o) =>
      o.setName("userid").setDescription("User ID to warn (if not mentioning)").setRequired(false)
    )
    .addStringOption((o) =>
      o.setName("reason").setDescription("Reason for warning").setRequired(true)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),

  new SlashCommandBuilder()
    .setName("purge")
    .setDescription("Bulk delete messages from this channel")
    .addIntegerOption((o) =>
      o
        .setName("amount")
        .setDescription("Number of messages to delete (1–100)")
        .setMinValue(1)
        .setMaxValue(100)
        .setRequired(true)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),

  new SlashCommandBuilder()
    .setName("muteall")
    .setDescription("Server-mute all members in a voice channel")
    .addChannelOption((o) =>
      o
        .setName("channel")
        .setDescription("Voice channel to mute (defaults to your current VC)")
        .addChannelTypes(ChannelType.GuildVoice)
        .setRequired(false)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.MuteMembers),

  new SlashCommandBuilder()
    .setName("unmuteall")
    .setDescription("Remove server-mute from all members in a voice channel")
    .addChannelOption((o) =>
      o
        .setName("channel")
        .setDescription("Voice channel to unmute (defaults to your current VC)")
        .addChannelTypes(ChannelType.GuildVoice)
        .setRequired(false)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.MuteMembers),

  new SlashCommandBuilder()
    .setName("moveall")
    .setDescription("Move all members from one voice channel to another")
    .addChannelOption((o) =>
      o
        .setName("from")
        .setDescription("Source voice channel (defaults to your current VC)")
        .addChannelTypes(ChannelType.GuildVoice)
        .setRequired(false)
    )
    .addChannelOption((o) =>
      o
        .setName("to")
        .setDescription("Destination voice channel")
        .addChannelTypes(ChannelType.GuildVoice)
        .setRequired(true)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.MoveMembers),
].map((cmd) => cmd.toJSON());

// ─── Register Slash Commands ──────────────────────────────────────────────────

async function registerSlashCommands() {
  const rest = new REST({ version: "10" }).setToken(process.env.TOKEN);
  try {
    console.log("🔄 Registering slash commands...");
    await rest.put(Routes.applicationCommands(process.env.CLIENT_ID), {
      body: slashCommands,
    });
    console.log("✅ Slash commands registered.");
  } catch (err) {
    console.error("Failed to register slash commands:", err);
  }
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function modEmbed({ action, target, moderator, reason, extra = "" }) {
  const colors = {
    Kick: 0xf59e0b,
    Ban: 0xef4444,
    Unban: 0x22c55e,
    Mute: 0xa855f7,
    Unmute: 0x22c55e,
    Warn: 0xf97316,
    Purge: 0x3b82f6,
    "Mute All": 0xa855f7,
    "Unmute All": 0x22c55e,
    "Move All": 0x0ea5e9,
  };
  return new EmbedBuilder()
    .setColor(colors[action] ?? 0x6b7280)
    .setTitle(`🔨 ${action}`)
    .addFields(
      { name: "User", value: `${target.tag ?? target} (${target.id ?? target})`, inline: true },
      { name: "Moderator", value: `${moderator.tag}`, inline: true },
      { name: "Reason", value: reason || "No reason provided" }
    )
    .setFooter({ text: extra || "" })
    .setTimestamp();
}

function noPermission(subject) {
  return new EmbedBuilder()
    .setColor(0xef4444)
    .setDescription(`❌ ${subject}`);
}

// Resolves @mention OR raw user ID → GuildMember
async function resolveMember(guild, arg) {
  if (!arg) return null;
  const id = arg.replace(/[<@!>]/g, ""); // strip mention formatting
  try { return await guild.members.fetch(id); } catch { return null; }
}

// Resolves #mention OR raw channel ID → GuildChannel (voice only)
async function resolveVoiceChannel(guild, arg) {
  if (!arg) return null;
  const id = arg.replace(/[<#>]/g, "");
  try {
    const ch = await guild.channels.fetch(id);
    return ch?.type === ChannelType.GuildVoice ? ch : null;
  } catch { return null; }
}

// ─── Slash Command Handler ────────────────────────────────────────────────────

client.on("interactionCreate", async (interaction) => {
  if (!interaction.isChatInputCommand()) return;

  const { commandName, options, guild, member, user } = interaction;

  // Owner-only gate
  if (!isOwner(user.id)) {
    return interaction.reply({ embeds: [ownerOnlyEmbed()], ephemeral: true });
  }

  const reply = async (embed, ephemeral = false) => {
    await interaction.reply({ embeds: [embed], ephemeral });
  };

  if (commandName === "kick") {
    const rawId = options.getString("userid");
    const target = options.getMember("user") ?? (rawId ? await guild.members.fetch(rawId).catch(() => null) : null);
    if (!target) return reply(noPermission("Please provide a valid user mention or ID."), true);
    const reason = options.getString("reason") || "No reason provided";
    if (!target.kickable) return reply(noPermission("I cannot kick this user."), true);
    await target.kick(reason);
    await reply(modEmbed({ action: "Kick", target: target.user, moderator: user, reason }));
  }

  else if (commandName === "ban") {
    const rawId = options.getString("userid");
    const target = options.getMember("user") ?? (rawId ? await guild.members.fetch(rawId).catch(() => null) : null);
    const reason = options.getString("reason") || "No reason provided";
    const days = options.getInteger("days") ?? 0;
    if (target) {
      if (!target.bannable) return reply(noPermission("I cannot ban this user."), true);
      await target.ban({ deleteMessageDays: days, reason });
      await reply(modEmbed({ action: "Ban", target: target.user, moderator: user, reason }));
    } else if (rawId) {
      // Ban by ID even if not in server
      try {
        await guild.bans.create(rawId, { deleteMessageDays: days, reason });
        await reply(modEmbed({ action: "Ban", target: { tag: `ID: ${rawId}`, id: rawId }, moderator: user, reason }));
      } catch { await reply(noPermission("Could not ban that user ID."), true); }
    } else {
      await reply(noPermission("Please provide a valid user mention or ID."), true);
    }
  }

  else if (commandName === "unban") {
    const userId = options.getString("userid");
    const reason = options.getString("reason") || "No reason provided";
    try {
      const unbanned = await guild.members.unban(userId, reason);
      await reply(modEmbed({ action: "Unban", target: unbanned, moderator: user, reason }));
    } catch {
      await reply(noPermission("Could not find a banned user with that ID."), true);
    }
  }

  else if (commandName === "mute") {
    const rawId = options.getString("userid");
    const target = options.getMember("user") ?? (rawId ? await guild.members.fetch(rawId).catch(() => null) : null);
    if (!target) return reply(noPermission("Please provide a valid user mention or ID."), true);
    const duration = options.getInteger("duration");
    const reason = options.getString("reason") || "No reason provided";
    if (!target.moderatable) return reply(noPermission("I cannot mute this user."), true);
    await target.timeout(duration * 60 * 1000, reason);
    await reply(modEmbed({ action: "Mute", target: target.user, moderator: user, reason, extra: `Duration: ${duration} minute(s)` }));
  }

  else if (commandName === "unmute") {
    const rawId = options.getString("userid");
    const target = options.getMember("user") ?? (rawId ? await guild.members.fetch(rawId).catch(() => null) : null);
    if (!target) return reply(noPermission("Please provide a valid user mention or ID."), true);
    if (!target.moderatable) return reply(noPermission("I cannot unmute this user."), true);
    await target.timeout(null);
    await reply(modEmbed({ action: "Unmute", target: target.user, moderator: user, reason: "Timeout removed" }));
  }

  else if (commandName === "warn") {
    const rawId = options.getString("userid");
    const target = options.getMember("user") ?? (rawId ? await guild.members.fetch(rawId).catch(() => null) : null);
    if (!target) return reply(noPermission("Please provide a valid user mention or ID."), true);
    const reason = options.getString("reason");
    try {
      await target.send({ embeds: [new EmbedBuilder().setColor(0xf97316).setTitle("⚠️ You have been warned").addFields({ name: "Server", value: guild.name }, { name: "Reason", value: reason }).setTimestamp()] });
    } catch { /* DMs closed */ }
    await reply(modEmbed({ action: "Warn", target: target.user, moderator: user, reason }));
  }

  else if (commandName === "purge") {
    const amount = options.getInteger("amount");
    const deleted = await interaction.channel.bulkDelete(amount, true);
    await interaction.reply({ embeds: [new EmbedBuilder().setColor(0x3b82f6).setDescription(`🗑️ Deleted **${deleted.size}** message(s).`)], ephemeral: true });
  }

  else if (commandName === "muteall" || commandName === "unmuteall") {
    const isMuting = commandName === "muteall";
    const vcOption = options.getChannel("channel");
    const vc = vcOption ?? member.voice?.channel;
    if (!vc) return reply(noPermission("Please specify a voice channel or join one first."), true);

    await interaction.deferReply();
    const members = vc.members.filter((m) => !m.user.bot);
    let count = 0;
    for (const [, m] of members) {
      try { await m.voice.setMute(isMuting, `${isMuting ? "Mute" : "Unmute"} All by ${user.tag}`); count++; }
      catch { /* skip */ }
    }
    await interaction.editReply({
      embeds: [new EmbedBuilder()
        .setColor(isMuting ? 0xa855f7 : 0x22c55e)
        .setTitle(`🎙️ ${isMuting ? "Mute All" : "Unmute All"}`)
        .addFields(
          { name: "Channel", value: vc.name, inline: true },
          { name: "Affected", value: `${count} member(s)`, inline: true },
          { name: "Moderator", value: user.tag }
        )
        .setTimestamp()]
    });
  }

  else if (commandName === "moveall") {
    const fromVc = options.getChannel("from") ?? member.voice?.channel;
    const toVc = options.getChannel("to");
    if (!fromVc) return reply(noPermission("Please specify a source channel or join one first."), true);
    if (fromVc.id === toVc.id) return reply(noPermission("Source and destination channels must be different."), true);

    await interaction.deferReply();
    const members = fromVc.members.filter((m) => !m.user.bot);
    let count = 0;
    for (const [, m] of members) {
      try { await m.voice.setChannel(toVc); count++; }
      catch { /* skip */ }
    }
    await interaction.editReply({
      embeds: [new EmbedBuilder()
        .setColor(0x0ea5e9)
        .setTitle("🚀 Move All")
        .addFields(
          { name: "From", value: fromVc.name, inline: true },
          { name: "To", value: toVc.name, inline: true },
          { name: "Moved", value: `${count} member(s)`, inline: true },
          { name: "Moderator", value: user.tag }
        )
        .setTimestamp()]
    });
  }
});

// ─── Prefix Command Handler ───────────────────────────────────────────────────

client.on("messageCreate", async (message) => {
  if (message.author.bot || !message.content.startsWith(PREFIX)) return;

  // Owner-only gate
  if (!isOwner(message.author.id)) return;

  const args = message.content.slice(PREFIX.length).trim().split(/\s+/);
  const command = args.shift().toLowerCase();
  const { guild, member, author, channel } = message;

  const send = (embed) => channel.send({ embeds: [embed] });

  // !kick @user|ID [reason]
  if (command === "kick") {
    const target = await resolveMember(guild, args[0]);
    if (!target) return send(noPermission("Please mention a user or provide a valid user ID."));
    const reason = args.slice(1).join(" ") || "No reason provided";
    if (!target.kickable) return send(noPermission("I cannot kick this user."));
    await target.kick(reason);
    await send(modEmbed({ action: "Kick", target: target.user, moderator: author, reason }));
  }

  // !ban @user|ID [days] [reason]
  else if (command === "ban") {
    const target = await resolveMember(guild, args[0]);
    if (!target) return send(noPermission("Please mention a user or provide a valid user ID."));
    const days = parseInt(args[1]) || 0;
    const reason = args.slice(isNaN(parseInt(args[1])) ? 1 : 2).join(" ") || "No reason provided";
    if (!target.bannable) return send(noPermission("I cannot ban this user."));
    await target.ban({ deleteMessageDays: Math.min(days, 7), reason });
    await send(modEmbed({ action: "Ban", target: target.user, moderator: author, reason }));
  }

  // !unban @user|ID [reason]
  else if (command === "unban") {
    const id = args[0]?.replace(/[<@!>]/g, "");
    if (!id) return send(noPermission("Please provide a user ID or mention to unban."));
    const reason = args.slice(1).join(" ") || "No reason provided";
    try {
      const unbanned = await guild.members.unban(id, reason);
      await send(modEmbed({ action: "Unban", target: unbanned, moderator: author, reason }));
    } catch {
      await send(noPermission("Could not find a banned user with that ID."));
    }
  }

  // !mute @user|ID <minutes> [reason]
  else if (command === "mute") {
    const target = await resolveMember(guild, args[0]);
    if (!target) return send(noPermission("Please mention a user or provide a valid user ID."));
    const duration = parseInt(args[1]);
    if (!duration || duration < 1) return send(noPermission("Please provide a valid duration in minutes."));
    const reason = args.slice(2).join(" ") || "No reason provided";
    if (!target.moderatable) return send(noPermission("I cannot mute this user."));
    await target.timeout(duration * 60 * 1000, reason);
    await send(modEmbed({ action: "Mute", target: target.user, moderator: author, reason, extra: `Duration: ${duration} minute(s)` }));
  }

  // !unmute @user|ID
  else if (command === "unmute") {
    const target = await resolveMember(guild, args[0]);
    if (!target) return send(noPermission("Please mention a user or provide a valid user ID."));
    if (!target.moderatable) return send(noPermission("I cannot unmute this user."));
    await target.timeout(null);
    await send(modEmbed({ action: "Unmute", target: target.user, moderator: author, reason: "Timeout removed" }));
  }

  // !warn @user|ID <reason>
  else if (command === "warn") {
    const target = await resolveMember(guild, args[0]);
    if (!target) return send(noPermission("Please mention a user or provide a valid user ID."));
    const reason = args.slice(1).join(" ") || "No reason provided";
    try {
      await target.send({ embeds: [new EmbedBuilder().setColor(0xf97316).setTitle("⚠️ You have been warned").addFields({ name: "Server", value: guild.name }, { name: "Reason", value: reason }).setTimestamp()] });
    } catch { /* DMs closed */ }
    await send(modEmbed({ action: "Warn", target: target.user, moderator: author, reason }));
  }

  // !purge <amount>
  else if (command === "purge") {
    const amount = parseInt(args[0]);
    if (!amount || amount < 1 || amount > 100)
      return send(noPermission("Please provide a number between 1 and 100."));
    const deleted = await channel.bulkDelete(amount, true);
    const confirmation = await send(new EmbedBuilder().setColor(0x3b82f6).setDescription(`🗑️ Deleted **${deleted.size}** message(s).`));
    setTimeout(() => confirmation.delete().catch(() => {}), 5000);
  }

  // !muteall [#channel|ID]  /  !unmuteall [#channel|ID]
  else if (command === "muteall" || command === "unmuteall") {
    const isMuting = command === "muteall";
    const vc = args[0]
      ? await resolveVoiceChannel(guild, args[0])
      : member.voice?.channel;
    if (!vc) return send(noPermission("Please provide a voice channel mention/ID or join one first."));

    const members = vc.members.filter((m) => !m.user.bot);
    let count = 0;
    for (const [, m] of members) {
      try { await m.voice.setMute(isMuting, `${isMuting ? "Mute" : "Unmute"} All by ${author.tag}`); count++; }
      catch { /* skip */ }
    }
    await send(new EmbedBuilder()
      .setColor(isMuting ? 0xa855f7 : 0x22c55e)
      .setTitle(`🎙️ ${isMuting ? "Mute All" : "Unmute All"}`)
      .addFields(
        { name: "Channel", value: vc.name, inline: true },
        { name: "Affected", value: `${count} member(s)`, inline: true },
        { name: "Moderator", value: author.tag }
      )
      .setTimestamp());
  }

  // !moveall <#dest|ID>  OR  !moveall <#source|ID> <#dest|ID>
  else if (command === "moveall") {
    let fromVc, toVc;
    if (args.length >= 2) {
      [fromVc, toVc] = await Promise.all([
        resolveVoiceChannel(guild, args[0]),
        resolveVoiceChannel(guild, args[1]),
      ]);
    } else if (args.length === 1) {
      fromVc = member.voice?.channel;
      toVc = await resolveVoiceChannel(guild, args[0]);
    } else {
      return send(noPermission("Usage: `!moveall #dest` or `!moveall #source #dest` (mention or ID)"));
    }

    if (!fromVc) return send(noPermission("Please join a voice channel or provide a valid source channel ID."));
    if (!toVc) return send(noPermission("Could not find the destination voice channel."));
    if (fromVc.id === toVc.id) return send(noPermission("Source and destination must be different channels."));

    const members = fromVc.members.filter((m) => !m.user.bot);
    let count = 0;
    for (const [, m] of members) {
      try { await m.voice.setChannel(toVc); count++; }
      catch { /* skip */ }
    }
    await send(new EmbedBuilder()
      .setColor(0x0ea5e9)
      .setTitle("🚀 Move All")
      .addFields(
        { name: "From", value: fromVc.name, inline: true },
        { name: "To", value: toVc.name, inline: true },
        { name: "Moved", value: `${count} member(s)`, inline: true },
        { name: "Moderator", value: author.tag }
      )
      .setTimestamp());
  }

  // !help
  else if (command === "help") {
    await send(
      new EmbedBuilder()
        .setColor(0x6366f1)
        .setTitle("🛡️ Moderation Commands")
        .setDescription("Works as both `!command` and `/command`\nAll user args accept `@mention` **or** raw ID")
        .addFields(
          { name: "`kick @user|ID [reason]`", value: "Kick a member" },
          { name: "`ban @user|ID [days] [reason]`", value: "Ban a member" },
          { name: "`unban @user|ID [reason]`", value: "Unban a member" },
          { name: "`mute @user|ID <minutes> [reason]`", value: "Timeout a member" },
          { name: "`unmute @user|ID`", value: "Remove timeout from a member" },
          { name: "`warn @user|ID <reason>`", value: "Warn a member via DM" },
          { name: "`purge <1-100>`", value: "Bulk delete messages" },
          { name: "`muteall [#vc|ID]`", value: "Server-mute everyone in a VC" },
          { name: "`unmuteall [#vc|ID]`", value: "Remove server-mute from everyone in a VC" },
          { name: "`moveall [#source|ID] #dest|ID`", value: "Move everyone from one VC to another" }
        )
        .setFooter({ text: `Prefix: ${PREFIX}` })
        .setTimestamp()
    );
  }
});

// ─── Ready ────────────────────────────────────────────────────────────────────

client.once("ready", async () => {
  console.log(`🤖 Logged in as ${client.user.tag}`);
  await registerSlashCommands();
});

client.login(process.env.TOKEN).catch((err) => console.error("Login error:", err));