console.log('content.js загружен!');

function getLastQuestion() {
  let bubbles = Array.from(document.querySelectorAll('.message-bubble__text'));
  if (!bubbles.length) return null;
  // Берём последний "чужой" пузырь, чтобы не брать свои же ответы
  return bubbles[bubbles.length-1].innerText.trim();
}

function insertReply(text) {
  const textarea = document.querySelector('textarea');
  if (textarea) {
    textarea.value = text;
    textarea.dispatchEvent(new Event('input', { bubbles: true }));
  }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "generate_reply") {
    let question = getLastQuestion();
    if (!question) {
      chrome.runtime.sendMessage({type:"popup_status", text:"Вопрос не найден"});
      sendResponse({ok: false});
      return;
    }
    chrome.storage.sync.get("openaiKey", (data) => {
      if (!data.openaiKey) {
        chrome.runtime.sendMessage({type:"popup_status", text:"Введите API ключ"});
        sendResponse({ok: false});
        return;
      }
      generateAIReply(question, data.openaiKey, sendResponse);
    });
    // Скажем Chrome, что ответ будет асинхронным
    return true;
  }
});

// Асинхронная функция генерации AI-ответа
async function generateAIReply(question, key, sendResponse) {
  chrome.runtime.sendMessage({type:"popup_status", text:"Запрос к AI..."});
  try {
    let resp = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${key}`
      },
      body: JSON.stringify({
        model: "gpt-3.5-turbo", // если есть доступ к gpt-4o — можно поставить "gpt-4o"
        messages: [{role: "user", content: "Ответь вежливо и кратко клиенту: "+question}],
        max_tokens: 120
      })
    });
    let data = await resp.json();
    let answer = (data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content)
      ? data.choices[0].message.content.trim()
      : "Ошибка AI";
    insertReply(answer);
    chrome.runtime.sendMessage({type:"popup_status", text:"Готово!"});
    sendResponse({ok: true});
  } catch (e) {
    chrome.runtime.sendMessage({type:"popup_status", text:"Ошибка AI"});
    sendResponse({ok: false});
  }
}
