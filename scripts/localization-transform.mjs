import ts from 'typescript';
import { createHash } from 'node:crypto';
import { decodeHTML } from 'entities';

const attributes=new Set(['title','description','placeholder','aria-label','alt','label','name','headline','greeting','actionLabel']);
const fields=new Set(['label','title','description','definition','method','tooltip','placeholder','message','action','summary','headline','reason','detail','emptyMessage','errorMessage','outcome']);
const protectedData=/\/(seed|firm-pool|ap-workforce|workforce-org|workforce-fields|profile|org-hierarchy|rm-fields|types|session)\./;
const agentModules=/\/(ask-router|ask-atlas|digest|reasoning|shortlist|rm-reports|provenance|coach|em|handover|response-packs|scenarios)\./;
export function translationKey(text){return 'copy_'+createHash('sha256').update(text).digest('hex').slice(0,16);}
export function localizeSource(source,filename,catalogue={}) {
  if(!/\/src\/(routes|components|data|lib)\//.test(filename)||/\/(locales|integrations|__tests__)\//.test(filename)||protectedData.test(filename))return {code:source,catalogue};
  const file=ts.createSourceFile(filename,source,ts.ScriptTarget.Latest,true,filename.endsWith('tsx')?ts.ScriptKind.TSX:ts.ScriptKind.TS);
  const edits=[];
  let formatting=false,reactive=false;
  function add(node,text,values,jsx=false){
    if(!/[a-zA-Z]/.test(text)||/^([\w-]+\/|https?:|atlas-|\/)/.test(text))return;
    // Keep existing keys stable, but store the characters React should display.
    const key=translationKey(text);catalogue[key]=decodeHTML(text);
    const call=`atlasT(${JSON.stringify(key)}${values?`, {${values}}`:''})`;
    edits.push({start:node.getStart(file),end:node.end,text:jsx?`{${call}}`:call});
  }
  function isCopy(node){
    const parent=node.parent;
    let owner=parent;
    while(owner&&!ts.isJsxAttribute(owner)&&!ts.isStatement(owner))owner=owner.parent;
    if(owner&&ts.isJsxAttribute(owner)&&!attributes.has(owner.name.getText(file)))return false;
    if(ts.isArrayLiteralExpression(parent)&&/\/(rm-dashboard-config|report-navigation)\./.test(filename)){
      let declaration=parent;
      while(declaration&&!ts.isVariableDeclaration(declaration)&&!ts.isStatement(declaration))declaration=declaration.parent;
      return declaration&&ts.isVariableDeclaration(declaration)&&['TILE_DEFINITIONS','RM_REPORT_TABS'].includes(declaration.name.getText(file))&&(/\/rm-dashboard-config\./.test(filename)||parent.elements[0]!==node);
    }
    if(ts.isPropertyAssignment(parent)&&/\/rm-global-filters\./.test(filename)&&parent.parent?.getText(file).startsWith('{portfolio:'))return true;
    if(ts.isPropertyAssignment(parent)&&/\/digest\./.test(filename)&&parent.name.getText(file)==='kind')return true;
    if(ts.isPropertyAssignment(parent)&&/\/open-demand\./.test(filename)&&parent.parent?.parent?.getText(file).startsWith('DEMAND_SCOPES'))return true;
    if(ts.isJsxAttribute(parent))return attributes.has(parent.name.getText(file));
    if(ts.isPropertyAssignment(parent)&&parent.initializer===node)return fields.has(parent.name.getText(file).replace(/['"]/g,''));
    if(ts.isCallExpression(parent)&&parent.arguments[0]===node){
      const call=parent.expression.getText(file);
      return /(?:toast(?:\.(?:error|success|info))?|Error|alert)$/.test(call);
    }
    if(ts.isBinaryExpression(parent)&&parent.operatorToken.kind!==ts.SyntaxKind.PlusToken)return false;
    if(ts.isJsxExpression(parent))return true;
    let ancestor=parent;
    while(ancestor && (ts.isConditionalExpression(ancestor)||ts.isParenthesizedExpression(ancestor)))ancestor=ancestor.parent;
    if(ancestor&&ts.isJsxExpression(ancestor))return true;
    return agentModules.test(filename)&&ts.isReturnStatement(parent)&&ts.isTemplateExpression(node);
  }
  function walk(node){
    if(ts.isJsxExpression(node)&&node.expression&&ts.isJsxElement(node.parent)){
      const expression=node.expression;
      if(!ts.isStringLiteral(expression)&&!ts.isTemplateExpression(expression)&&!ts.isConditionalExpression(expression)&&!ts.isBinaryExpression(expression)&&!ts.isJsxElement(expression)&&!ts.isJsxSelfClosingElement(expression)&&!ts.isArrowFunction(expression)){
        const text=expression.getText(file);
        if(!/\.(map|filter|toFixed)\(|\.(name|client|skills?|country|city|initials|email|id|context)\b|^(children|brand|link)$/.test(text)){
          edits.push({start:expression.getStart(file),end:expression.getStart(file),text:'atlasCopy('});
          edits.push({start:expression.end,end:expression.end,text:')'});
        }
      }
    }
    if(ts.isFunctionDeclaration(node)&&node.name&&/^[A-Z]/.test(node.name.text)&&node.body){
      let jsx=false;
      function find(child){if(ts.isJsxElement(child)||ts.isJsxSelfClosingElement(child))jsx=true;else ts.forEachChild(child,find);}
      find(node.body);
      if(jsx){edits.push({start:node.body.getStart(file)+1,end:node.body.getStart(file)+1,text:'\nuseAtlasTranslation();\n'});reactive=true;}
    }
    if(ts.isCallExpression(node)&&ts.isPropertyAccessExpression(node.expression)&&/\/src\/(routes|components)\//.test(filename)){
      const method=node.expression.name.text;
      if(['toLocaleString','toLocaleDateString','toLocaleTimeString'].includes(method)){
        const arg=node.arguments[0];
        if(arg){edits.push({start:arg.getStart(file),end:arg.end,text:'atlasLocale()'});}
        else {edits.push({start:node.end-1,end:node.end-1,text:'atlasLocale()'});}
        formatting=true;
      }
      if(method==='toFixed'){
        const digits=node.arguments[0]?.getText(file)??'0';
        edits.push({start:node.getStart(file),end:node.end,text:`atlasNumber(${node.expression.expression.getText(file)}, {minimumFractionDigits:${digits},maximumFractionDigits:${digits}})`});formatting=true;return;
      }
    }
    if(ts.isJsxText(node)){
      const raw=node.getFullText(file);const text=raw.replace(/\s+/g,' ');
      if(text.trim()) {add(node,text,undefined,true);return;}
    }
    if(ts.isStringLiteral(node)&&isCopy(node)){add(node,node.text,undefined,ts.isJsxAttribute(node.parent));return;}
    if(ts.isNoSubstitutionTemplateLiteral(node)&&isCopy(node)){add(node,node.text);return;}
    if(ts.isTemplateExpression(node)&&isCopy(node)){
      let text=node.head.text;const params=[];
      node.templateSpans.forEach((span,index)=>{text+=`{{value${index}}}`+span.literal.text;params.push(`value${index}: (${span.expression.getText(file)})`);});
      add(node,text,params.join(', '));return;
    }
    ts.forEachChild(node,walk);
  }
  walk(file);
  if(!edits.length)return {code:source,catalogue};
  let code=source;
  for(const edit of edits.sort((a,b)=>b.start-a.start))code=code.slice(0,edit.start)+edit.text+code.slice(edit.end);
  code=`import { t as atlasT, translateCopy as atlasCopy${formatting?', getLocale as atlasLocale, formatNumber as atlasNumber':''} } from '@/locales/i18n';\n${reactive?"import { useTranslation as useAtlasTranslation } from 'react-i18next';\n":''}`+code;
  return {code,catalogue};
}
export function localizationPlugin(){
  return {name:'atlas-localization',enforce:'pre',transform(source,id){
    const filename=id.split('?')[0];
    if(!filename||! /\.[jt]sx?$/.test(filename))return;
    const result=localizeSource(source,filename);
    if(result.code!==source)return {code:result.code,map:null};
  }};
}