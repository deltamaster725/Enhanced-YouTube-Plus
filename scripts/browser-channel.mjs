export const browserChannel=process.env.YTE_BROWSER||'msedge';
if(!['msedge','chromium','chrome'].includes(browserChannel))throw new Error('YTE_BROWSER must be msedge, chromium or chrome.');
export async function reportBrowser(context){console.log(`BROWSER: ${context.browser()?.browserType().name()} ${context.browser()?.version()} (requested ${browserChannel})`);}
