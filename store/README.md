# Конфигурация сборки

config.json задаёт профиль Edge, config.chrome.json — совместимый Chromium-профиль. Конфигурация содержит только публичные адреса и контакт, без секретов.

`node scripts/build-store.mjs` создаёт отдельный каталог, `node scripts/check-store.mjs` проверяет устанавливаемые файлы и локальные ссылки. Для повторной сборки задайте новый YTE_STORE_OUTPUT.

publicationEndpoint=null означает отсутствие общего сервиса: локальные проекты передаются JSON-файлом. Сайт: https://seldom-skillful-bowling.tilda.ws/ . Поддержка: enhancedyoutube@gmail.com.
