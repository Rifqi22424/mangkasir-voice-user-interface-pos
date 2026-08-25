export const normalizeVoiceText = (input: string): string => {
  let text = input.toLowerCase();
  
  // Replace anything that is not alphanumeric, space, dot, comma, or hyphen with space
  text = text.replace(/[^a-z0-9\s.,-]/g, ' ');
  
  // Remove dots/commas/hyphens that are not surrounded by digits
  text = text.replace(/([^0-9])[.,-]/g, '$1 ');
  text = text.replace(/[.,-]([^0-9])/g, ' $1');
  
  // Remove standalone or edge punctuation
  text = text.replace(/^[.,-]+|[.,-]+$/g, ' ');

  // Separate letters and numbers (e.g. rp15000 -> rp 15000, 15rb -> 15 rb)
  text = text.replace(/([a-z])([0-9])/g, '$1 $2');
  text = text.replace(/([0-9])([a-z])/g, '$1 $2');

  text = text.replace(/([a-z]+)nya\b/g, '$1');

  const tokens = text.split(' ').filter(Boolean);

  text = tokens
    .filter(token => !FILLER_WORDS.includes(token))
    .join(' ');

  console.log("text normalize", text);

  return text;
};

const FILLER_WORDS = [
  'nya',
  'dong',
  'deh',
  'sih',
  'nih',
  'ya',
  'yah',
  'belum',
  'aja',
  'nah',
  'dia',
  'kak',
  'boleh',
  'bisa',
  'ka',
  'kakak',
  'kaka',
  'bantu',
  'jangan',
  'tadi',
  'diterima',
  // 'makasih',
  'makasi',
  'sama',
  'aja',
  'lah',
  'pak',
  'bu',
  'bapak',
  'bukan',
  'yang',
  'ke',
  'bukannya',
  'ibu',
  'mas',
  'saya',
  'dia',
  'kamu',
  'kita',
  'tadi',
  'kenapa',
  'ini',
  'itu',
  'kan',
  'juga',
  'kok',
  'ko',
  'please',
  'tolong',
  'mohon',
  'coba',
  'sekalian',
];