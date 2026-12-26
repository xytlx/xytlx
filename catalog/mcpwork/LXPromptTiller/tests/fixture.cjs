'use strict';
const prompt = {
  name: 'gallery', title: 'Gallery', description: 'Listen',
  arguments: [
    {name:'work',required:true,description:'Work title'},
    {name:'hint',required:false,description:'Detail'}
  ],
  messages: [
    {role:'user',text:'Show {{ work }}.'},
    {role:'assistant',text:'Which part?'},
    {role:'user',text:'{{work}}:{{hint}}'}
  ]
};
module.exports = {format:'LXPromptTiller/1',prompts:[prompt,{...structuredClone(prompt),name:'second'}]};
