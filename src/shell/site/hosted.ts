/**
 * Facts about the maintainer's hosted copy at nbg-rates.env.ge. A self-hosted deployment runs the same code under its
 * own host and serves none of the pages, which answer only on SITE_HOST; only the Lambda entry lists
 * HOSTED_SERVER_ICONS. The one value every entry shares is SITE_ORIGIN as the project's website in SERVER_IDENTITY
 * (server.ts), because the page documents the project, not one deployment.
 */
import type { Icon } from '@modelcontextprotocol/server';

export const SITE_HOST = 'nbg-rates.env.ge';
export const SITE_ORIGIN = `https://${SITE_HOST}`;
export const MCP_URL = `${SITE_ORIGIN}/mcp`;
export const REPOSITORY_URL = 'https://github.com/akalongman/nbg-rates-mcp';
export const ISSUES_URL = `${REPOSITORY_URL}/issues`;
export const OPERATOR = 'Avtandil Kikabidze';
/** The hosted connector's listing in Claude's Connectors Directory; its slug is permanent once published. */
export const DIRECTORY_URL = 'https://claude.ai/directory/connectors/nbg-rates';

/** The icon the hosted server lists in serverInfo, on its own origin. */
export const HOSTED_SERVER_ICONS: readonly Icon[] = [
    { src: `${SITE_ORIGIN}/icon.png`, mimeType: 'image/png', sizes: ['512x512'] },
];
