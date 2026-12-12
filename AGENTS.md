# AGENTS.md - Extension Games React

This is a Chrome extension built with React, TypeScript, and Vite for comparing game prices across different stores.

## Project Structure

See README.md (section "Estrutura"). Popup = `src/App.tsx`; page block = `src/content/`;
service worker = `src/background/`; store readers = `src/lojas/`; affiliate links = `src/config/afiliados.ts`.

## Commands

| Command | Description |
|---------|-------------|
| `npm run build` | Typecheck + build popup/background and the content script (outputs to `dist/`) |
| `npm run watch` | Rebuild popup/background on change |
| `npm test` | Vitest unit tests |
| `npm run lint` | Run ESLint on all `.ts` and `.tsx` files |

## TypeScript Configuration

- **Strict mode enabled** (`strict: true`)
- Target: ES2020
- Module: ESNext with bundler resolution
- `verbatimModuleSyntax: true` - All imports/exports must be explicit
- `noUnusedLocals: true` and `noUnusedParameters: true` - No unused code allowed

## Code Style Guidelines

### Imports

- Use double quotes for imports: `import { useState } from "react";`
- Group imports in this order:
  1. React/core imports
  2. Third-party library imports
  3. Internal imports (components, utils)
  4. CSS/style imports

```typescript
// Correct
import { useState, useEffect } from "react";

// Incorrect
import { useState } from 'react';
```

### Naming Conventions

| Element | Convention | Example |
|---------|------------|---------|
| Components | PascalCase | `App`, `GameCard` |
| Hooks | camelCase with `use` prefix | `useGameData` |
| Functions | camelCase | `fetchGameFromStorage` |
| Types/Interfaces | PascalCase | `GameInfo`, `StorageData` |
| Variables | camelCase | `gameList`, `currentPrice` |
| Constants | camelCase or UPPER_SNAKE | `MAX_RETRIES` or `maxRetries` |

### TypeScript Types

- Use `type` keyword for simple type aliases
- Use `interface` for object shapes that may be extended
- Always annotate function parameters and return types

```typescript
// Good
type GameInfo = {
  gameName: string;
  price: string;
};

interface StorageData {
  games: GameInfo[];
  lastUpdated: Date;
}

// Function annotations
function fetchGame(id: string): Promise<GameInfo | null>
```

### React Components

- Use functional components with hooks
- Always export default for page/entry components
- Use named exports for reusable components
- Destructure props when possible

```typescript
// Page/entry component
const App = () => { ... };
export default App;

// Reusable component
export const GameCard = ({ game }: GameCardProps) => { ... };
```

### Styling

- No UI library: shared CSS in `src/ui/estilos.css` (classes prefixed `pj-`), used by the popup
  and injected into the page block inside a shadow DOM (`?inline` import).

### Error Handling

- Always handle Chrome API errors (check `chrome.runtime.lastError`)
- Use optional chaining when accessing potentially undefined values
- Provide fallback values for null/undefined cases

```typescript
// Chrome API error handling
chrome.tabs.sendMessage(tabId, { type: "CHECK_STEAM" }, (response) => {
  if (chrome.runtime.lastError) {
    console.error(chrome.runtime.lastError);
    return;
  }
  // Handle response
});

// Optional chaining
const gameName = game?.gameName ?? "Unknown";
```

### Chrome Extension Patterns

- Use `chrome.storage.local` for persistent storage
- Use `chrome.storage.onChanged` for reactive updates
- Use `chrome.tabs.onUpdated` and `chrome.tabs.onActivated` for tab events
- Service worker runs in `src/background/background.ts`

```typescript
// Storage
chrome.storage.local.get("key", (result) => { ... });
chrome.storage.local.set({ key: value });

// Message passing
chrome.runtime.onMessage.addListener((message) => { ... });
chrome.tabs.sendMessage(tabId, { type: "ACTION" }, callback);
```

## ESLint Rules

The project uses:
- `@typescript-eslint/recommended` - TypeScript ESLint rules
- `react-hooks/recommended` - React hooks best practices
- `react-refresh/only-export-components` - Only export components with react-refresh

Key rules enforced:
- No unused variables (`noUnusedLocals`, `noUnusedParameters`)
- Strict TypeScript type checking
- React hooks rules (exhaustive-deps, etc.)

## Build Output

Vite builds to `dist/` with multiple entry points:
- `popup.js` - Popup script
- `background.js` - Service worker (ES module)
- `content.js` - Content script (IIFE, built by `vite.content.config.ts`)
- Assets in root of dist/

## Notes

- This is a Chrome extension project - code must comply with Manifest V3
- The popup renders `App.tsx` into `#root` element
- Background script handles cross-tab communication and storage
