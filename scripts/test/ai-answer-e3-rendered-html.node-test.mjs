import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { JSDOM } from 'jsdom';

const base='https://tinystepslearning.com';
const cases=[
  {
    slug:'why-child-reads-words-but-does-not-understand-story',
    heading:'When accurate word reading is not enough for story understanding',
    educationalLink:'/resources/vocabulary/context-clues-for-kids',
  },
  {
    slug:'child-knows-grammar-but-makes-mistakes',
    heading:'How to correct grammar without turning every conversation into a test',
    educationalLink:'/resources/grammar/common-grammar-mistakes-for-kids',
  },
  {
    slug:'child-gives-one-word-answers',
    heading:'First check whether your child struggles to start speaking or to expand an answer',
  },
  {
    slug:'child-understands-english-but-does-not-speak',
    heading:'First distinguish speaking initiation from short replies and sentence difficulties',
  },
  {
    slug:'phonics-for-parents-guide',
    heading:'What this phonics guide covers and which guide to read next',
  },
];
for(const {slug,heading,educationalLink} of cases){
  test('rendered parent article '+slug+' retains clean topic sections and index metadata',()=>{
    const html=readFileSync(path.join('dist','blog',slug,'index.html'),'utf8');
    const doc=new JSDOM(html).window.document;
    const main=doc.querySelector('main');
    const text=(main?.textContent||'').replace(/\s+/g,' ').trim();
    assert.ok(main && text.length>800,'real article main content exists');
    assert.ok(text.includes(heading),'editorial section is preserved in prerendered HTML');
    if(educationalLink){
      const matching=Array.from(main.querySelectorAll('a[href]')).filter(a=>{
        try{return new URL(a.getAttribute('href'),base).href===base+educationalLink;}catch{return false;}
      });
      assert.equal(matching.length,1,'one visible contextual link, without duplicate rendered overlays');
      const destination=new JSDOM(readFileSync(path.join('dist',educationalLink.slice(1),'index.html'),'utf8')).window.document;
      assert.equal(destination.querySelector('link[rel="canonical"]')?.getAttribute('href'),base+educationalLink);
      assert.ok(!/\bnoindex\b/i.test(destination.querySelector('meta[name="robots"]')?.getAttribute('content')||''));
    }
    assert.doesNotMatch(text,/\bBlog\s+#?\d+\b/i,'no internal content-production sequence numbers');
    assert.equal(doc.querySelectorAll('link[rel="canonical"]').length,1);
    assert.equal(doc.querySelector('link[rel="canonical"]')?.getAttribute('href'),base+'/blog/'+slug);
    assert.ok(!/\bnoindex\b/i.test(doc.querySelector('meta[name="robots"]')?.getAttribute('content')||''));
    const graph=[];
    for(const script of doc.querySelectorAll('script[type="application/ld+json"]')){
      const value=JSON.parse(script.textContent||'null');
      const collect=x=>{if(Array.isArray(x))x.forEach(collect);else if(x&&typeof x==='object'){graph.push(x);if(x['@graph'])collect(x['@graph']);}};
      collect(value);
    }
    const canonical=base+'/blog/'+slug;
    const hasCorrectArticle=graph.some(article=>{
      const types=Array.isArray(article['@type'])?article['@type']:[article['@type']];
      if(!types.includes('BlogPosting'))return false;
      if(article.url!==undefined && article.url!==canonical)return false;
      if(article.url===canonical)return true;
      const pageId=typeof article.mainEntityOfPage==='string'?article.mainEntityOfPage:article.mainEntityOfPage?.['@id'];
      return graph.some(node=>{
        const nodeTypes=Array.isArray(node['@type'])?node['@type']:[node['@type']];
        return nodeTypes.includes('WebPage')&&node['@id']===pageId&&node.url===canonical;
      });
    });
    assert.ok(hasCorrectArticle,'BlogPosting must identify a canonical URL directly or via its actual WebPage node');
  });
}
