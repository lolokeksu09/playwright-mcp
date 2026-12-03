# playwright-mcp — карта репозитория

Пакет Playwright MCP и изолированный браузерный QA-адаптер. Карта охватывает основные точки входа ветки `main`.

## Где искать по задаче

| Задача | С чего начать |
|---|---|
| Граница пакета и механизм Playwright | [README.md](src/README.md) → [cli.js](cli.js) → [index.js](index.js) |
| Изолированный QA-адаптер | [README.md](deploy/chatgpt-qa/README.md) → [gateway.cjs](deploy/chatgpt-qa/gateway.cjs) → [smoke.mjs](deploy/chatgpt-qa/smoke.mjs) |
| Проверки взаимодействия с браузером | [click.spec.ts](tests/click.spec.ts) → [capabilities.spec.ts](tests/capabilities.spec.ts) → [playwright.config.ts](playwright.config.ts) |

## Дерево ключевых файлов

- [.github/workflows/](.github/workflows)
- [cli.js](cli.js)
- [deploy/chatgpt-qa/](deploy/chatgpt-qa)
  - [gateway.cjs](deploy/chatgpt-qa/gateway.cjs)
  - [README.md](deploy/chatgpt-qa/README.md)
  - [smoke.mjs](deploy/chatgpt-qa/smoke.mjs)
- [index.js](index.js)
- [playwright.config.ts](playwright.config.ts)
- [README.md](README.md)
- [src/README.md](src/README.md)
- [tests/](tests)
  - [capabilities.spec.ts](tests/capabilities.spec.ts)
  - [click.spec.ts](tests/click.spec.ts)

## Как продолжить работу

Чтобы посмотреть остальные отслеживаемые файлы выбранной части проекта, выполните из корня:

```sh
git ls-files -- src
```

Структура сверена с коммитом `cacc96fef02b`. Чтобы найти добавленные, перенесённые и удалённые файлы после этой ревизии:

```sh
git diff --name-status --diff-filter=ADR -M cacc96fef02b HEAD
```

При переносе указанного файла или появлении нового основного модуля обновите его маршрут в карте вместе с изменением.
