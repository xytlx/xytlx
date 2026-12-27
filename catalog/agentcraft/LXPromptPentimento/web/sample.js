'use strict';
function example(){
  const first='Write a label for a small museum.\nName the object and explain its purpose.';
  const base='Write a gallery label in two sentences.\nStart with the object’s name.\nUse plain language. Keep it under 45 words.';
  const next='Write a gallery label in two sentences.\nStart with a visible detail.\nUse plain language. Keep it under 35 words.';
  let book=Ledger.run('create',{title:'Gallery wall labels',titleVersion:'First sketch',prompt:first}).book;
  const add=(op,data)=>{book=Ledger.run(op,{book,...data}).book;};
  for (const [titleVersion,prompt] of [['Plain language',first+'\nUse plain language.'],['Object first',base],['Detail first',next]]) {
    const parent=book.revisions.length;
    add('freeze',{version:parent});
    add('revise',{parent,titleVersion,prompt});
  }
  add('publish',{version:3});
  const cases=[
    ['Stoneware bowl, 1932. Pale blue glaze pools in the grooves of a hand-carved rim.',
      'This stoneware bowl was made in 1932. The maker carved grooves into the rim, where the pale blue glaze collected.',
      'A pale blue line deepens in each groove around the rim. The glaze settled in these hand-cut channels on a stoneware bowl from 1932.'],
    ['Linen sampler, 1884. Rows of red thread form a crooked alphabet.',
      'This linen sampler dates to 1884. Its letters, stitched in red, wander up and down the cloth.',
      'Red letters wobble across rows of linen. Someone stitched this alphabet sampler in 1884.'],
    ['Pocket compass, 1906. A fine crack crosses its brass case.',
      'A pocket compass from 1906 bears a fine crack. The mark runs across the brass case.',
      'A thin crack runs across the brass. It marks the case of a pocket compass made in 1906.'],
    ['Paper lantern, undated. Five bamboo ribs show through striped paper.',
      'Five bamboo ribs support this paper lantern. Its paper shade is striped.',
      'Five slim ribs show through the striped paper. Bamboo gives this lantern its shape.'],
    ['Walnut box, 1910. The lid carries an inlaid maple crescent.',
      'This walnut box dates to 1910. A maple crescent is set into its lid.',null]
  ];
  cases.forEach(([input,left,right],i)=>{
    const caseId=i+1;
    add('add_case',{input});
    add('answer',{caseId,version:3,text:left});
    if (right) add('answer',{caseId,version:4,text:right});
    if (i===1 || i===2) add('vote',{a:3,b:4,caseId,winner:i===1?4:3,
      reason:i===1?'The opening captures the uneven letters.':'The date and object are clearer together.'});
  });
  book.sample=true;
  return book;
}
