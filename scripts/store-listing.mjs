export function validateStoreListing(value,config){
 if(!value||value.language!=='ru')throw Error('Current store listing must describe the Russian UI.');
 for(const field of ['name','shortDescription','singlePurpose','description'])if(typeof value[field]!=='string'||!value[field].trim())throw Error('Missing listing field: '+field);
 if(value.name!=='Enhanced YouTube+')throw Error('Store name must match the extension.');
 if(value.shortDescription.length>132)throw Error('Short description is too long for a shared store manifest.');
 if(value.description.length<250||value.description.length>10000)throw Error('Edge listing description must be 250–10000 characters.');
 const expected=config.publicationEndpoint?'official-optional':'local-only';if(value.publicationMode!==expected)throw Error('Listing publication mode does not match the compiled service configuration; review description and disclosures first.');
 if(!Array.isArray(value.searchTerms)||value.searchTerms.some(term=>typeof term!=='string'||!term.trim()))throw Error('Invalid search terms.');
 return value;
}
