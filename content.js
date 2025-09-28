console.log('🤖 AVITO AI content.js загружен!');

function getLastQuestion() {
  // Попробуем разные селекторы для сообщений Авито
  const selectors = [
    '.message-bubble__text',
    '[data-marker="message-bubble/text"]',
    '.message__text',
    '.messenger-message__text',
    '.chat-message__text',
    '[class*="message"][class*="text"]'
  ];

  let bubbles = [];
  for (const selector of selectors) {
    bubbles = Array.from(document.querySelectorAll(selector));
    if (bubbles.length > 0) {
      console.log(`✅ Найдены сообщения с селектором: ${selector}`, bubbles.length);
      break;
    }
  }

  if (!bubbles.length) {
    console.log('❌ Сообщения не найдены. Проверьте селекторы.');
    return null;
  }

  // Берём последнее сообщение
  const lastMessage = bubbles[bubbles.length-1].innerText.trim();
  console.log('📨 Последнее сообщение:', lastMessage);
  return lastMessage;
}

function insertReply(text) {
  // Попробуем разные селекторы для поля ввода
  const selectors = [
    'textarea[placeholder*="сообщение"]',
    'textarea[placeholder*="Сообщение"]',
    '[data-marker="messenger-compose/input"]',
    '.messenger-compose__input textarea',
    '.chat-input textarea',
    'textarea'
  ];

  let textarea = null;
  for (const selector of selectors) {
    textarea = document.querySelector(selector);
    if (textarea) {
      console.log(`✅ Найдено поле ввода с селектором: ${selector}`);
      break;
    }
  }

  if (textarea) {
    textarea.value = text;
    textarea.focus();

    // Попробуем разные события для обновления
    ['input', 'change', 'keydown', 'keyup'].forEach(eventType => {
      textarea.dispatchEvent(new Event(eventType, { bubbles: true }));
    });

    console.log('✅ Ответ вставлен:', text);
  } else {
    console.log('❌ Поле ввода не найдено');
  }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('📩 Получено сообщение:', message);

  if (message.type === "generate_reply") {
    console.log('🚀 Начинаем генерацию ответа...');

    let question = getLastQuestion();
    if (!question) {
      console.log('❌ Вопрос не найден');
      chrome.runtime.sendMessage({type:"popup_status", text:"Вопрос не найден"});
      sendResponse({ok: false});
      return;
    }

    console.log('✅ Вопрос найден:', question);

    chrome.storage.sync.get("openaiKey", (data) => {
      console.log('🔑 Проверяем API ключ...');
      if (!data.openaiKey) {
        console.log('❌ API ключ не найден');
        chrome.runtime.sendMessage({type:"popup_status", text:"Введите API ключ"});
        sendResponse({ok: false});
        return;
      }

      console.log('✅ API ключ найден, отправляем запрос...');
      generateAIReply(question, data.openaiKey, sendResponse);
    });

    // Скажем Chrome, что ответ будет асинхронным
    return true;
  }
});

// Асинхронная функция генерации AI-ответа
async function generateAIReply(question, key, sendResponse) {
  console.log('🤖 Отправляем запрос к OpenAI...');
  chrome.runtime.sendMessage({type:"popup_status", text:"Запрос к AI..."});

  try {
    console.log('📤 Данные запроса:', {
      question: question,
      keyLength: key ? key.length : 0
    });

    let resp = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${key}`
      },
      body: JSON.stringify({
        model: "gpt-3.5-turbo",
        messages: [{role: "user", content: "Ответь вежливо и кратко клиенту: "+question}],
        max_tokens: 120
      })
    });

    console.log('📥 Статус ответа:', resp.status, resp.statusText);

    if (!resp.ok) {
      const errorText = await resp.text();
      console.log('❌ Ошибка API:', errorText);
      chrome.runtime.sendMessage({type:"popup_status", text:`Ошибка API: ${resp.status}`});
      sendResponse({ok: false});
      return;
    }

    let data = await resp.json();
    console.log('📊 Ответ от API:', data);

    let answer = (data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content)
      ? data.choices[0].message.content.trim()
      : "Ошибка AI";

    console.log('💬 Генерированный ответ:', answer);

    insertReply(answer);
    chrome.runtime.sendMessage({type:"popup_status", text:"Готово!"});
    sendResponse({ok: true});
  } catch (e) {
    console.log('❌ Ошибка:', e);
    chrome.runtime.sendMessage({type:"popup_status", text:"Ошибка AI"});
    sendResponse({ok: false});
  }
}
