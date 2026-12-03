export type ReleaseConfiguration={channel:'development'|'edge'|'chrome';publicationEndpoint:string|null;supportUrl:string|null;supportEmail:string|null;helpUrl:string|null;privacyUrl:string|null};
declare const __YTE_RELEASE__:ReleaseConfiguration;
export const releaseConfiguration:ReleaseConfiguration=typeof __YTE_RELEASE__==='undefined'?{channel:'development',publicationEndpoint:null,supportUrl:null,supportEmail:null,helpUrl:null,privacyUrl:null}:__YTE_RELEASE__;
export const storeBuild=releaseConfiguration.channel!=='development';
