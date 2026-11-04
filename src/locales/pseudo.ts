const accents: Record<string,string> = { a:'á',e:'ë',i:'ï',o:'ö',u:'ü',A:'Á',E:'Ë',I:'Ï',O:'Ö',U:'Ü' };
/** Expand only copy: interpolation values remain untouched and readable. */
export function pseudoLocalize(text:string):string {
  return text.split(/(\{\{[^}]+\}\})/g).map(part => {
    if (part.startsWith('{{') || !/\p{L}/u.test(part)) return part;
    const accented = part.replace(/[aeiou]/gi, char => accents[char] ?? char);
    return accented + 'ː'.repeat(Math.ceil(part.length * 0.4));
  }).join('');
}