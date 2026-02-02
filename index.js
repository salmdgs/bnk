const {
  Client,
  GatewayIntentBits,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  Events
} = require('discord.js');
const fs = require('fs');

/* ================== إعدادات ================== */
const TOKEN = process.env.DISCORD_TOKEN;
const LOG_CHANNEL_ID = '1467935791693955123';
const TRANSFER_FEE_PERCENT = 1;
const BANK_FILE = './bank.json';

/* ================== البوت ================== */
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.DirectMessages
  ]
});

/* ================== أدوات التخزين ================== */
function loadBank() {
  if (!fs.existsSync(BANK_FILE)) {
    fs.writeFileSync(BANK_FILE, JSON.stringify({}));
  }
  return JSON.parse(fs.readFileSync(BANK_FILE));
}

function saveBank(data) {
  fs.writeFileSync(BANK_FILE, JSON.stringify(data, null, 2));
}

/* ================== IBAN (4 أرقام) ================== */
function generateIBAN(bank) {
  let iban;
  do {
    iban = Math.floor(1000 + Math.random() * 9000).toString();
  } while (Object.values(bank).some(u => u.iban === iban));
  return iban;
}

/* ================== لوق ================== */
async function sendLog(embed) {
  if (!LOG_CHANNEL_ID || LOG_CHANNEL_ID === 'PUT_LOG_CHANNEL_ID_HERE') return;
  const channel = await client.channels.fetch(LOG_CHANNEL_ID).catch(() => null);
  if (channel) channel.send({ embeds: [embed] });
}

/* ================== أوامر ================== */
client.on(Events.MessageCreate, async msg => {
  if (msg.author.bot) return;
  const bank = loadBank();

  /* ===== بنك ===== */
  if (msg.content === 'بنك') {
    const embed = new EmbedBuilder()
      .setTitle('بنك  فور لايف المركزي 🏦')
      .setDescription('اختر العملية البنكية')
      .setColor('#2ecc71');

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('bank_create').setLabel('إنشاء حساب').setStyle(ButtonStyle.Success),
      new ButtonBuilder().setCustomId('bank_balance').setLabel('رصيدي').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId('bank_transfer').setLabel('تحويل').setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId('bank_deposit').setLabel('إيداع').setStyle(ButtonStyle.Success),
      new ButtonBuilder().setCustomId('bank_withdraw').setLabel('سحب').setStyle(ButtonStyle.Danger)
    );

    msg.reply({ embeds: [embed], components: [row] });
  }

  /* ===== رصيدي كتابي ===== */
  if (msg.content === 'رصيدي') {
    if (!bank[msg.author.id]) {
      return msg.reply('❌ لا تملك حساب بنكي');
    }

    const u = bank[msg.author.id];
    const embed = new EmbedBuilder()
      .setTitle('💰 رصيدك البنكي')
      .addFields(
        { name: '💵 الكاش', value: `${u.cash}`, inline: true },
        { name: '🏦 البنك', value: `${u.bank}`, inline: true }
      )
      .setColor('#3498db');

    msg.reply({ embeds: [embed] });
  }
});

/* ================== الأزرار ================== */
client.on(Events.InteractionCreate, async i => {
  if (!i.isButton()) return;
  const bank = loadBank();

  /* ===== إنشاء حساب ===== */
  if (i.customId === 'bank_create') {
    if (bank[i.user.id]) {
      return i.reply({ content: '❌ لديك حساب مسبقاً', ephemeral: true });
    }

    const iban = generateIBAN(bank);
    bank[i.user.id] = {
      iban,
      cash: 0,
      bank: 0,
      frozen: false,
      createdAt: Date.now()
    };
    saveBank(bank);

    const embed = new EmbedBuilder()
      .setTitle('✅ تم إنشاء الحساب')
      .setDescription(`IBAN الخاص بك: **${iban}**`)
      .setColor('#2ecc71');

    i.reply({ embeds: [embed], ephemeral: true });

    sendLog(
      new EmbedBuilder()
        .setTitle('📄 إنشاء حساب جديد')
        .setDescription(`👤 <@${i.user.id}>\nIBAN: **${iban}**`)
        .setColor('#27ae60')
    );
  }

  /* ===== رصيدي زر ===== */
  if (i.customId === 'bank_balance') {
    if (!bank[i.user.id]) {
      return i.reply({ content: '❌ لا تملك حساب', ephemeral: true });
    }

    const u = bank[i.user.id];
    const embed = new EmbedBuilder()
      .setTitle('💰 رصيدك')
      .addFields(
        { name: '💵 كاش', value: `${u.cash}`, inline: true },
        { name: '🏦 بنك', value: `${u.bank}`, inline: true }
      )
      .setColor('#3498db');

    i.reply({ embeds: [embed], ephemeral: true });
  }
});

client.login(TOKEN);
/* ================== تحويل (Modal) ================== */
client.on(Events.InteractionCreate, async i => {

  const bank = loadBank();

  if (i.isButton()) {

    if (i.customId === 'bank_transfer') {
      const modal = new ModalBuilder()
        .setCustomId('bank_transfer_modal')
        .setTitle('💸 تحويل بنكي')
        .addComponents(
          new ActionRowBuilder().addComponents(
            new TextInputBuilder()
              .setCustomId('transfer_iban')
              .setLabel('IBAN')
              .setStyle(TextInputStyle.Short)
              .setRequired(true)
          ),
          new ActionRowBuilder().addComponents(
            new TextInputBuilder()
              .setCustomId('transfer_amount')
              .setLabel('المبلغ')
              .setStyle(TextInputStyle.Short)
              .setRequired(true)
          )
        );

      return await i.showModal(modal); // ⬅️ فقط
    }

  }

  if (i.isModalSubmit()) {

    if (i.customId === 'bank_transfer_modal') {
      // تنفيذ التحويل هنا
      return i.reply({ content: 'تم التحويل', flags: 64 });
    }

  }

});

/* ================== زر الإيداع ================== */
client.on(Events.InteractionCreate, async i => {
  if (!i.isButton()) return;
  if (i.customId !== 'bank_deposit') return;

  const modal = new ModalBuilder()
    .setCustomId('bank_deposit_modal')
    .setTitle('💳 إيداع بنكي');

  const amountInput = new TextInputBuilder()
    .setCustomId('deposit_amount')
    .setLabel('المبلغ')
    .setStyle(TextInputStyle.Short)
    .setRequired(true);

  modal.addComponents(
    new ActionRowBuilder().addComponents(amountInput)
  );

  await i.showModal(modal);
});
/* ================== تنفيذ الإيداع ================== */
client.on(Events.InteractionCreate, async i => {
  if (!i.isModalSubmit()) return;
  if (i.customId !== 'bank_deposit_modal') return;

  const bank = loadBank();

  if (!bank[i.user.id]) {
    return i.reply({ content: '❌ لا تملك حساب بنكي', ephemeral: true });
  }

  const user = bank[i.user.id];

  if (user.frozen) {
    return i.reply({ content: '⛔ حسابك موقوف عن الخدمات البنكية', ephemeral: true });
  }

  const amount = parseInt(i.fields.getTextInputValue('deposit_amount'));

  if (isNaN(amount) || amount <= 0) {
    return i.reply({ content: '❌ مبلغ غير صحيح', ephemeral: true });
  }

  if (user.cash < amount) {
    return i.reply({ content: '❌ لا تملك كاش كافي', ephemeral: true });
  }

  user.cash -= amount;
  user.bank += amount;
  saveBank(bank);

  const embed = new EmbedBuilder()
    .setTitle('💳 إيداع ناجح')
    .addFields(
      { name: 'المبلغ', value: `${amount}`, inline: true },
      { name: '🏦 رصيد البنك', value: `${user.bank}`, inline: true }
    )
    .setColor('#2ecc71');

  await i.reply({ embeds: [embed], ephemeral: true });

  sendLog(
    new EmbedBuilder()
      .setTitle('💳 عملية إيداع')
      .setDescription(`👤 <@${i.user.id}>\n💰 المبلغ: ${amount}`)
      .setColor('#1abc9c')
  );
});
/* ================== زر السحب ================== */
client.on(Events.InteractionCreate, async i => {
  if (!i.isButton()) return;
  if (i.customId !== 'bank_withdraw') return;

  const modal = new ModalBuilder()
    .setCustomId('bank_withdraw_modal')
    .setTitle('💸 سحب بنكي');

  const amountInput = new TextInputBuilder()
    .setCustomId('withdraw_amount')
    .setLabel('المبلغ')
    .setStyle(TextInputStyle.Short)
    .setRequired(true);

  modal.addComponents(
    new ActionRowBuilder().addComponents(amountInput)
  );

  await i.showModal(modal);
});
/* ================== تنفيذ السحب ================== */
client.on(Events.InteractionCreate, async i => {
  if (!i.isModalSubmit()) return;
  if (i.customId !== 'bank_withdraw_modal') return;

  const bank = loadBank();

  if (!bank[i.user.id]) {
    return i.reply({ content: '❌ لا تملك حساب بنكي', ephemeral: true });
  }

  const user = bank[i.user.id];

  if (user.frozen) {
    return i.reply({ content: '⛔ حسابك موقوف عن الخدمات البنكية', ephemeral: true });
  }

  const amount = parseInt(i.fields.getTextInputValue('withdraw_amount'));

  if (isNaN(amount) || amount <= 0) {
    return i.reply({ content: '❌ مبلغ غير صحيح', ephemeral: true });
  }

  if (user.bank < amount) {
    return i.reply({ content: '❌ رصيد البنك غير كافي', ephemeral: true });
  }

  user.bank -= amount;
  user.cash += amount;
  saveBank(bank);

  const embed = new EmbedBuilder()
    .setTitle('💸 سحب ناجح')
    .addFields(
      { name: 'المبلغ', value: `${amount}`, inline: true },
      { name: '💵 الكاش', value: `${user.cash}`, inline: true }
    )
    .setColor('#e74c3c');

  await i.reply({ embeds: [embed], ephemeral: true });

  sendLog(
    new EmbedBuilder()
      .setTitle('💸 عملية سحب')
      .setDescription(`👤 <@${i.user.id}>\n💰 المبلغ: ${amount}`)
      .setColor('#c0392b')
  );
});
/* ================== أمر تحكم ================== */
client.on(Events.MessageCreate, async msg => {
  if (msg.author.bot) return;
  if (msg.content !== 'تحكم') return;

  const embed = new EmbedBuilder()
    .setTitle('⚙️ لوحة تحكم البنك')
    .setDescription('اختر العملية الإدارية')
    .setColor('#e67e22');

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('admin_freeze').setLabel('إيقاف / تشغيل خدمات').setStyle(ButtonStyle.Danger),
    new ButtonBuilder().setCustomId('admin_add').setLabel('إضافة أموال').setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId('admin_remove').setLabel('إزالة أموال').setStyle(ButtonStyle.Danger),
    new ButtonBuilder().setCustomId('admin_iban').setLabel('عرض IBAN').setStyle(ButtonStyle.Secondary)
  );

  msg.reply({ embeds: [embed], components: [row] });
});
/* ================== إيقاف / تشغيل ================== */
client.on(Events.InteractionCreate, async i => {
  if (!i.isButton()) return;
  if (i.customId !== 'admin_freeze') return;

  const modal = new ModalBuilder()
    .setCustomId('admin_freeze_modal')
    .setTitle('⛔ إيقاف / تشغيل خدمات');

  const ibanInput = new TextInputBuilder()
    .setCustomId('freeze_iban')
    .setLabel('IBAN (4 أرقام)')
    .setStyle(TextInputStyle.Short)
    .setRequired(true);

  modal.addComponents(
    new ActionRowBuilder().addComponents(ibanInput)
  );

  await i.showModal(modal);
});
client.on(Events.InteractionCreate, async i => {
  if (!i.isModalSubmit()) return;
  if (i.customId !== 'admin_freeze_modal') return;

  const bank = loadBank();
  const iban = i.fields.getTextInputValue('freeze_iban');
  const entry = Object.entries(bank).find(([_, u]) => u.iban === iban);

  if (!entry) {
    return i.reply({ content: '❌ IBAN غير موجود', ephemeral: true });
  }

  entry[1].frozen = !entry[1].frozen;
  saveBank(bank);

  const status = entry[1].frozen ? '⛔ موقوف' : '✅ مفعل';

  i.reply({
    embeds: [
      new EmbedBuilder()
        .setTitle('⚙️ تحديث حالة الحساب')
        .setDescription(`IBAN: **${iban}**\nالحالة: ${status}`)
        .setColor('#e74c3c')
    ],
    ephemeral: true
  });

  sendLog(
    new EmbedBuilder()
      .setTitle('⚙️ تغيير حالة حساب')
      .setDescription(`👮 <@${i.user.id}>\nIBAN: **${iban}**\nالحالة: ${status}`)
      .setColor('#d35400')
  );
});
/* ================== إضافة أموال ================== */
client.on(Events.InteractionCreate, async i => {
  if (!i.isButton()) return;
  if (i.customId !== 'admin_add') return;

  const modal = new ModalBuilder()
    .setCustomId('admin_add_modal')
    .setTitle('➕ إضافة أموال');

  modal.addComponents(
    new ActionRowBuilder().addComponents(
      new TextInputBuilder()
        .setCustomId('add_iban')
        .setLabel('IBAN')
        .setStyle(TextInputStyle.Short)
        .setRequired(true)
    ),
    new ActionRowBuilder().addComponents(
      new TextInputBuilder()
        .setCustomId('add_amount')
        .setLabel('المبلغ')
        .setStyle(TextInputStyle.Short)
        .setRequired(true)
    )
  );

  await i.showModal(modal);
});
client.on(Events.InteractionCreate, async i => {
  if (!i.isModalSubmit()) return;
  if (i.customId !== 'admin_add_modal') return;

  const bank = loadBank();
  const iban = i.fields.getTextInputValue('add_iban');
  const amount = parseInt(i.fields.getTextInputValue('add_amount'));

  const entry = Object.entries(bank).find(([_, u]) => u.iban === iban);
  if (!entry || isNaN(amount) || amount <= 0) {
    return i.reply({ content: '❌ بيانات غير صحيحة', ephemeral: true });
  }

  entry[1].bank += amount;
  saveBank(bank);

  i.reply({
    embeds: [
      new EmbedBuilder()
        .setTitle('➕ تمت الإضافة')
        .setDescription(`IBAN: **${iban}**\nالمبلغ: **${amount}**`)
        .setColor('#2ecc71')
    ],
    ephemeral: true
  });

  sendLog(
    new EmbedBuilder()
      .setTitle('➕ إضافة أموال')
      .setDescription(`👮 <@${i.user.id}>\nIBAN: **${iban}**\nالمبلغ: ${amount}`)
      .setColor('#27ae60')
  );
});
/* ================== إزالة أموال ================== */
client.on(Events.InteractionCreate, async i => {
  if (!i.isButton()) return;
  if (i.customId !== 'admin_remove') return;

  const modal = new ModalBuilder()
    .setCustomId('admin_remove_modal')
    .setTitle('➖ إزالة أموال');

  modal.addComponents(
    new ActionRowBuilder().addComponents(
      new TextInputBuilder()
        .setCustomId('remove_iban')
        .setLabel('IBAN')
        .setStyle(TextInputStyle.Short)
        .setRequired(true)
    ),
    new ActionRowBuilder().addComponents(
      new TextInputBuilder()
        .setCustomId('remove_amount')
        .setLabel('المبلغ')
        .setStyle(TextInputStyle.Short)
        .setRequired(true)
    )
  );

  await i.showModal(modal);
});
client.on(Events.InteractionCreate, async i => {
  if (!i.isModalSubmit()) return;
  if (i.customId !== 'admin_remove_modal') return;

  const bank = loadBank();
  const iban = i.fields.getTextInputValue('remove_iban');
  const amount = parseInt(i.fields.getTextInputValue('remove_amount'));

  const entry = Object.entries(bank).find(([_, u]) => u.iban === iban);
  if (!entry || isNaN(amount) || amount <= 0) {
    return i.reply({ content: '❌ بيانات غير صحيحة', ephemeral: true });
  }

  entry[1].bank = Math.max(0, entry[1].bank - amount);
  saveBank(bank);

  i.reply({
    embeds: [
      new EmbedBuilder()
        .setTitle('➖ تمت الإزالة')
        .setDescription(`IBAN: **${iban}**\nالمبلغ: **${amount}**`)
        .setColor('#e74c3c')
    ],
    ephemeral: true
  });

  sendLog(
    new EmbedBuilder()
      .setTitle('➖ إزالة أموال')
      .setDescription(`👮 <@${i.user.id}>\nIBAN: **${iban}**\nالمبلغ: ${amount}`)
      .setColor('#c0392b')
  );
});
/* ================== عرض IBAN ================== */
client.on(Events.InteractionCreate, async i => {
  if (!i.isButton()) return;
  if (i.customId !== 'admin_iban') return;

  const modal = new ModalBuilder()
    .setCustomId('admin_iban_modal')
    .setTitle('🔍 عرض IBAN');

  modal.addComponents(
    new ActionRowBuilder().addComponents(
      new TextInputBuilder()
        .setCustomId('user_id')
        .setLabel('User ID')
        .setStyle(TextInputStyle.Short)
        .setRequired(true)
    )
  );

  await i.showModal(modal);
});
