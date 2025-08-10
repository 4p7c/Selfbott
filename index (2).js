const { Client } = require('discord.js-selfbot-v13');
const client = new Client({ checkUpdate: false, intents: [] });

const سومو = "By : سومو";

const statusTypes = {
  playing: 0,
  streaming: 1,
  listening: 2,
  watching: 3,
  custom: 4,
  competing: 5
};

let currentStatus = {
  type: 'playing',
  text: 'مع الأصدقاء',
  url: 'https://twitch.tv/example',
  largeImageKey: null,
  largeImageText: null,
  smallImageKey: null,
  smallImageText: null
};

let autoReplyMessage = null;

// لتخزين مؤشرات السبام حسب مستخدم
let spamIntervals = {};

function parseTime(str) {
  const match = str.match(/^(\d+)([smh])$/i);
  if (!match) return null;
  const num = parseInt(match[1], 10);
  const unit = match[2].toLowerCase();
  if (unit === 's') return num * 1000;
  if (unit === 'm') return num * 60 * 1000;
  if (unit === 'h') return num * 60 * 60 * 1000;
  return null;
}

client.once('ready', () => {
  console.log(`✅ تم تسجيل الدخول باسم ${client.user.tag}`);
  updateStatus();
  setInterval(updateStatus, 30000);
});

function updateStatus() {
  const activity = {
    name: currentStatus.text,
    type: statusTypes[currentStatus.type]
  };

  if (currentStatus.type === 'streaming') {
    activity.url = currentStatus.url;
  }

  if (currentStatus.largeImageKey || currentStatus.smallImageKey) {
    activity.assets = {};
    if (currentStatus.largeImageKey) {
      activity.assets.largeImage = currentStatus.largeImageKey;
      if (currentStatus.largeImageText) activity.assets.largeText = currentStatus.largeImageText;
    }
    if (currentStatus.smallImageKey) {
      activity.assets.smallImage = currentStatus.smallImageKey;
      if (currentStatus.smallImageText) activity.assets.smallText = currentStatus.smallImageText;
    }
  }

  client.user.setPresence({
    activities: [activity],
    status: 'online'
  });

  console.log(`🔄 تم تحديث الحالة: ${currentStatus.type} ${currentStatus.text}`);
}

client.on('messageCreate', async (message) => {
  if (message.author.id !== client.user.id) return;

  const content = message.content.trim();

  // أوامر تقليدية
  const args = content.split(/\s+/);
  const command = args[0].toLowerCase();

  if (command === '.status') {
    if (args.length < 3) {
      return message.edit('الاستخدام: .status [playing/watching/listening/streaming/competing] [النص]');
    }
    const type = args[1].toLowerCase();
    if (!statusTypes.hasOwnProperty(type)) {
      return message.edit('نوع الحالة يجب أن يكون: playing, watching, listening, streaming, أو competing');
    }
    const text = args.slice(2).join(' ');
    currentStatus.type = type;
    currentStatus.text = text;
    updateStatus();
    await message.edit(`✅ تم تغيير الحالة إلى: ${type} ${text}`);
    setTimeout(() => message.delete().catch(() => {}), 3000);
  }

  else if (command === '.streamurl') {
    if (args.length < 2) return message.edit('الاستخدام: .streamurl [رابط البث]');
    currentStatus.url = args[1];
    await message.edit(`✅ تم تحديث رابط البث: ${args[1]}`);
    setTimeout(() => message.delete().catch(() => {}), 3000);
  }

  else if (command === '.setimage') {
    if (args.length < 2) return message.edit('الاستخدام: .setimage [رابط الصورة] [نص اختياري]');
    currentStatus.largeImageKey = args[1];
    currentStatus.largeImageText = args.slice(2).join(' ') || null;
    updateStatus();
    await message.edit(`✅ تم تحديد صورة الحالة: ${args[1]}`);
    setTimeout(() => message.delete().catch(() => {}), 3000);
  }

  else if (command === '.setsmallimage') {
    if (args.length < 2) return message.edit('الاستخدام: .setsmallimage [رابط الصورة] [نص اختياري]');
    currentStatus.smallImageKey = args[1];
    currentStatus.smallImageText = args.slice(2).join(' ') || null;
    updateStatus();
    await message.edit(`✅ تم تحديد الصورة الصغيرة: ${args[1]}`);
    setTimeout(() => message.delete().catch(() => {}), 3000);
  }

  else if (command === '.removeimage') {
    currentStatus.largeImageKey = null;
    currentStatus.largeImageText = null;
    currentStatus.smallImageKey = null;
    currentStatus.smallImageText = null;
    updateStatus();
    await message.edit('✅ تم حذف جميع صور الحالة');
    setTimeout(() => message.delete().catch(() => {}), 3000);
  }

  else if (command === '.currentstatus') {
    await message.edit(`الحالة الحالية: ${currentStatus.type} - ${currentStatus.text}`);
    setTimeout(() => message.delete().catch(() => {}), 5000);
  }

  else if (command === '.setautoreply') {
    if (args.length < 2) return message.edit('الاستخدام: .setautoreply [نص الرد التلقائي]');
    autoReplyMessage = args.slice(1).join(' ');
    await message.edit(`✅ تم ضبط الرد التلقائي على الخاص إلى:\n${autoReplyMessage}`);
    setTimeout(() => message.delete().catch(() => {}), 4000);
  }

  else if (command === '.clearautoreply') {
    autoReplyMessage = null;
    await message.edit('🧹 تم مسح الرد التلقائي على الخاص');
    setTimeout(() => message.delete().catch(() => {}), 4000);
  }

  // === أمر السبام (.send) مع دعم ترتيب عشوائي للنص، المدة، المعرف
  else if (command === '.send') {
    if (args.length < 4) {
      return message.edit('❌ الاستخدام: .send <النص> <المدة مثل 5s/1m> <معرف القناة/المستخدم>').catch(() => {});
    }

    // تفكيك المعطيات
    let text = null;
    let durationStr = null;
    let channelId = null;

    for (let i = 1; i < args.length; i++) {
      const arg = args[i];
      if (!durationStr && /^[0-9]+[smh]$/i.test(arg)) {
        durationStr = arg;
      } else if (!channelId && /^\d{17,19}$/.test(arg)) {
        channelId = arg;
      } else {
        text = text ? text + ' ' + arg : arg;
      }
    }

    if (!text || !durationStr || !channelId) {
      return message.edit('❌ صيغة خاطئة. مثال: `.send الله اكبر 5s 123456789012345678`').catch(() => {});
    }

    const durationMs = parseTime(durationStr);
    if (!durationMs) {
      return message.edit('❌ صيغة المدة غير صحيحة، استخدم مثل: 5s أو 2m أو 1h').catch(() => {});
    }

    try {
      const target = await client.channels.fetch(channelId);
      if (!target) throw new Error('القناة غير موجودة');

      message.edit(`🚀 بدء السبام على <#${channelId}> كل ${durationMs / 1000} ثانية.`).catch(() => {});

      // إذا سبام سابق موجود نوقفه
      if (spamIntervals[message.author.id]) {
        clearInterval(spamIntervals[message.author.id]);
      }

      spamIntervals[message.author.id] = setInterval(() => {
        target.send(text).catch(() => {});
      }, durationMs);

    } catch (error) {
      message.edit('❌ لم أستطع العثور على القناة أو إرسال الرسائل.').catch(() => {});
      console.error(error);
    }

    setTimeout(() => message.delete().catch(() => {}), 5000);
  }

  // أمر إيقاف السبام
  else if (command === '.stop') {
    if (spamIntervals[message.author.id]) {
      clearInterval(spamIntervals[message.author.id]);
      delete spamIntervals[message.author.id];
      await message.edit('🛑 تم إيقاف السبام.').catch(() => {});
    } else {
      await message.edit('⚠️ لا يوجد سبام يعمل حالياً.').catch(() => {});
    }
    setTimeout(() => message.delete().catch(() => {}), 3000);
  }

  else if (command === '.help') {
    const helpText = `
🤖 أوامر Self-Bot

.status [نوع] [نص] - تغيير الحالة (playing, watching, listening, streaming, competing)
.streamurl [رابط] - تحديد رابط البث
.setimage [رابط] [نص اختياري] - صورة كبيرة للحالة
.setsmallimage [رابط] [نص اختياري] - صورة صغيرة للحالة
.removeimage - حذف جميع صور الحالة
.currentstatus - عرض الحالة الحالية
.setautoreply [نص] - ضبط الرد التلقائي على الخاص
.clearautoreply - مسح الرد التلقائي على الخاص
.send [نص] [مدة] [معرف] - إرسال سبام (ترتيب مرن)
.stop - إيقاف السبام
.help - عرض هذه الرسالة

${سومو}
    `;
    await message.edit(helpText);
    setTimeout(() => message.delete().catch(() => {}), 10000);
  }

  // حذف رسالة الأمر بعد 90 ثانية تلقائياً
  if (command.startsWith('.')) {
    setTimeout(() => {
      message.delete().catch(() => {});
    }, 90000);
  }
});

client.on('messageCreate', (message) => {
  if (message.channel.type === 'DM' && message.author.id !== client.user.id) {
    if (autoReplyMessage) {
      message.channel.send(autoReplyMessage).catch(() => {});
    }
  }
});

client.on('error', error => console.error('❌ خطأ في Self-Bot:', error));
process.on('unhandledRejection', error => console.error('❌ خطأ غير معالج:', error));

client.login('ODU4NTgxMDU5MDM2NjQzMzQ4.GHu2_D.mMEw7mpbxkYHpj67pEhL9YKQDKIUELdLgQ-MVI');