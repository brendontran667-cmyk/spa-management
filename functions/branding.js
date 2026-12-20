// Keep the image outside the tenant document, which is watched for revisions.
export const maxLogoBytes=256*1024;
const invalid=message=>{throw Object.assign(new Error(message),{httpCode:400,code:400})};

export function validateBranding(input){
 if(!input||typeof input!=='object'||Array.isArray(input))invalid('Thông tin tiệm không hợp lệ.');
 const name=typeof input.name==='string'?input.name.trim():'';
 if(!name||name.length>120)invalid('Tên tiệm cần từ 1 đến 120 ký tự.');
 if(!Object.hasOwn(input,'logo'))return {name};
 if(input.logo===null)return {name,logo:null};
 const s=input.logo;
 if(typeof s!=='string'||s.length>4*Math.ceil(maxLogoBytes/3)+40)invalid('Logo tối đa 256 KB.');
 const m=/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(s);
 if(!m)invalid('Logo cần có định dạng PNG, JPEG hoặc WebP.');
 const bytes=Buffer.from(m[2],'base64');
 if(!bytes.length||bytes.length>maxLogoBytes||bytes.toString('base64')!==m[2])invalid('Dữ liệu logo không hợp lệ.');
 const png=bytes.length>=24&&bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))&&bytes.toString('ascii',12,16)==='IHDR';
 const jpeg=bytes.length>=4&&bytes[0]===0xff&&bytes[1]===0xd8&&bytes[2]===0xff&&bytes.at(-2)===0xff&&bytes.at(-1)===0xd9;
 const webp=bytes.length>=16&&bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP'&&bytes.readUInt32LE(4)+8===bytes.length&&['VP8 ','VP8L','VP8X'].includes(bytes.toString('ascii',12,16));
 if(!(m[1]==='png'&&png||m[1]==='jpeg'&&jpeg||m[1]==='webp'&&webp))invalid('Nội dung ảnh không khớp định dạng logo.');
 return {name,logo:s};
}
