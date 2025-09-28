document.addEventListener('DOMContentLoaded', function() {
    // Загрузка сохранённого ключа при открытии popup
    chrome.storage.sync.get("openaiKey", (data) => {
      if (data.openaiKey) document.getElementById('apiKey').value = data.openaiKey;
    });
  
    // Сохранить ключ
    document.getElementById('save').onclick = function() {
      let key = document.getElementById('apiKey').value.trim();
      chrome.storage.sync.set({ openaiKey: key }, () => {
        document.getElementById('status').innerText = "Ключ сохранён";
        setTimeout(()=>{document.getElementById('status').innerText='';}, 1500);
      });
    };
  
    // Отправить запрос на генерацию ответа
    document.getElementById('reply').onclick = function() {
      document.getElementById('status').innerText = "Генерация ответа...";
      chrome.tabs.query({active:true,currentWindow:true}, tabs => {
        const tab = tabs[0];
        // Проверяем, что мы на нужной странице
        if (!tab.url.startsWith('https://www.avito.ru/messages')) {
          document.getElementById('status').innerText = "Открой чат Авито!";
          setTimeout(()=>{document.getElementById('status').innerText='';}, 2000);
          return;
        }
        chrome.tabs.sendMessage(tab.id, {type:"generate_reply"}, function(response) {
          if (chrome.runtime.lastError) {
            document.getElementById('status').innerText = "Нет чата на этой странице";
          }
        });
      });
    };
  
    // Получаем сообщения из content.js для отображения статуса
    chrome.runtime.onMessage.addListener((msg) => {
      if (msg.type === "popup_status") {
        document.getElementById('status').innerText = msg.text;
        setTimeout(()=>{document.getElementById('status').innerText='';}, 2000);
      }
    });
  });
  