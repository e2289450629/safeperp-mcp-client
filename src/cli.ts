#!/usr/bin/env node
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { createSafePerpMcpServer } from './server.js';

async function main() {
  const server = createSafePerpMcpServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error('[safeperp-mcp] Fatal startup error:', err);
  process.exit(1);
});
