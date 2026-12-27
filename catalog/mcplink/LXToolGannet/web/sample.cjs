'use strict';
const demo = (() => {
  const rows=[
    ['Archive','search_notes','query,limit','Search notebook titles and excerpts for a phrase.'],
    ['Workspace','list_files','folder,depth','List files in a folder up to a given depth.'],
    ['Atlas','get_coordinates','place,region','Find the latitude and longitude of a place.'],
    ['Library','search_papers','topic,year','Find papers by subject and publication year.'],
    ['Archive','read_note','note_id','Return a single note with its original formatting.'],
    ['Workspace','read_file','path,lines','Read the opening lines of a text file.'],
    ['Atlas','search_places','query,region','Search local place names within a region.'],
    ['Library','get_citation','paper_id,style','Format a reference for a saved paper.'],
    ['Archive','list_tags','prefix','List notebook tags that start with a prefix.'],
    ['Workspace','search_files','query,folder','Search file names under a folder.'],
    ['Atlas','get_distance','origin,destination','Measure the distance between two places.'],
    ['Library','list_authors','collection','List authors in the selected collection.'],
    ['Archive','get_metadata','note_id','Show the creation date and tags for a note.'],
    ['Workspace','get_metadata','path','Show file size and last edit time.'],
    ['Atlas','list_regions','country','List regions for a country.'],
    ['Library','get_abstract','paper_id','Read the abstract of a saved paper.'],
    ['Archive','list_notebooks','owner','List notebooks for an owner.'],
    ['Workspace','compare_files','left,right','Compare two text files line by line.'],
    ['Atlas','get_elevation','place','Look up the elevation of a named place.'],
    ['Library','list_collections','owner','List reading collections for an owner.'],
    ['Archive','list_revisions','note_id','Show the history of a note.'],
    ['Archive','find_links','note_id','List references from one note to another.'],
    ['Workspace','count_lines','path','Count lines in a text file.'],
    ['Archive','get_excerpt','note_id,lines','Read a short passage from a note.']
  ];
  const groups=new Map();
  for(const [source,name,args,description] of rows){
    const fields=args.split(',');
    const properties=Object.fromEntries(fields.map(f=>[f,{type:['limit','lines','year','depth'].includes(f)?'integer':'string'}]));
    if(!groups.has(source))groups.set(source,[]);
    groups.get(source).push({name,description,inputSchema:{type:'object',properties,required:[fields[0]]}});
  }
  const pages=[];
  for(const [source,tools] of groups){
    pages.push({source,tools:tools.slice(0,4),nextCursor:'more'},{source,cursor:'more',tools:tools.slice(4)});
  }
  return {pages};
})();
if(typeof module!=='undefined')module.exports=demo;
