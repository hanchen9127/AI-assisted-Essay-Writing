import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sourcePath = path.join(rootDir, 'src', 'data', 'phrase_src.txt');
const outputPath = path.join(rootDir, 'src', 'data', 'phrases.json');
const phraseCorrections = {
  'bite the bullect': 'bite the bullet'
};

const phraseDetails = {
  'draw the line': ['To set a clear limit on what is acceptable.', '划清界限；设定底线'],
  'take the world by storm': ['To become extremely popular or successful very quickly.', '风靡全球；迅速走红'],
  'hit rock bottom': ['To reach the lowest or worst point.', '跌到谷底；处于最低点'],
  'change the tide': ['To shift the direction or outcome of a situation.', '扭转局势；改变趋势'],
  'hold a place': ['To keep an important position or role.', '占有一席之地；保持位置'],
  'come to terms': ['To accept and deal with a difficult fact or situation.', '接受现实；妥协面对'],
  'run their course': ['To develop naturally until something finishes.', '顺其自然发展；告一段落'],
  'bear the weight': ['To carry a heavy responsibility or burden.', '承担重担；承受压力'],
  'break the bank': ['To cost too much money.', '花费巨大；倾家荡产'],
  'steal the spotlight': ['To attract the most attention.', '抢尽风头；成为焦点'],
  'throw in the towel': ['To give up or admit defeat.', '认输；放弃'],
  'fall through the cracks': ['To be overlooked or neglected by a system.', '被忽视；被遗漏'],
  'jump ship': ['To leave a job, group, or plan suddenly.', '跳槽；突然离开'],
  'make headlines': ['To become important news.', '成为头条新闻；引起广泛关注'],
  'take a toll': ['To cause harm, damage, or stress over time.', '造成损害；产生负面影响'],
  'cross the line': ['To go beyond acceptable behavior.', '越界；行为过分'],
  'crack the code': ['To solve a difficult problem or understand something complex.', '破解难题；找到方法'],
  'bite the dust': ['To fail, stop working, or be defeated.', '失败；报废；倒下'],
  'bite the bullet': ['To face a difficult or unpleasant situation bravely.', '硬着头皮面对；咬牙坚持'],
  'command attention': ['To strongly attract people’s notice or interest.', '吸引注意；引人注目'],
  'turn the tables': ['To reverse a situation and gain the advantage.', '扭转局面；反败为胜'],
  'hold water': ['To seem logical, valid, or believable.', '站得住脚；有说服力'],
  'call it a day': ['To stop working or finish an activity for now.', '收工；到此为止'],
  'fade into oblivion': ['To be forgotten over time.', '逐渐被遗忘'],
  'change anytime soon': ['To become different in the near future.', '很快发生改变'],
  'jump the gun': ['To act too early before the right time.', '操之过急；过早行动'],
  'fall flat': ['To fail to have the intended effect.', '失败；效果不佳'],
  'make ends meet': ['To have enough money to cover basic needs.', '维持生计；收支平衡'],
  'write off': ['To dismiss something as unimportant or not worth considering.', '不予考虑；认定无价值'],
  'double down': ['To strengthen one’s commitment to a decision or action.', '加倍坚持；强化立场'],
  'draw upon': ['To use knowledge, experience, or resources.', '利用；借鉴'],
  'laugh off': ['To treat something as unimportant by joking about it.', '一笑置之；用笑化解'],
  'under the radar': ['To happen without attracting attention.', '不引人注意；低调进行'],
  'in the limelight': ['To be the focus of public attention.', '处于聚光灯下；备受关注'],
  'on the fringes': ['To be at the edge of a group or activity.', '处于边缘；非主流'],
  'fall short': ['To fail to reach a standard or expectation.', '未达到；不符合期望'],
  'drift apart': ['To slowly become less close to someone.', '渐渐疏远'],
  'jump through hoops': ['To do many difficult or unnecessary tasks to achieve something.', '费尽周折；经历繁琐程序'],
  'hang by a thread': ['To be in a very uncertain or dangerous state.', '岌岌可危；命悬一线'],
  'call off': ['To cancel an event, plan, or activity.', '取消；叫停'],
  'wake up to': ['To become aware of a problem or reality.', '意识到；认识到'],
  'pull the rug': ['To suddenly remove support or create a major disadvantage.', '突然撤走支持；使人措手不及'],
  'hit the roof': ['To become extremely angry.', '大发雷霆；勃然大怒']
};

await mkdir(path.dirname(outputPath), { recursive: true });

if (!(await fileExists(sourcePath))) {
  if (await fileExists(outputPath)) {
    console.log(
      `phrase_src.txt was not found. Keeping existing ${path.relative(rootDir, outputPath)}.`
    );
    process.exit(0);
  }

  throw new Error(`Missing phrase source file: ${path.relative(rootDir, sourcePath)}.`);
}

const source = await readFile(sourcePath, 'utf8');
const seen = new Set();
const phrases = source
  .split(',')
  .map(normalizePhrase)
  .filter(Boolean)
  .filter((phrase) => {
    if (seen.has(phrase)) {
      return false;
    }

    seen.add(phrase);
    return true;
  })
  .map((phrase, index) => {
    const detail = phraseDetails[phrase];

    if (!detail) {
      throw new Error(`Missing explanation or translation for phrase: ${phrase}`);
    }

    return {
      id: `phrase-${String(index + 1).padStart(2, '0')}`,
      number: index + 1,
      phrase,
      explanation: detail[0],
      translation: detail[1]
    };
  });

await writeFile(outputPath, `${JSON.stringify(phrases, null, 2)}\n`, 'utf8');

console.log(`Generated ${phrases.length} phrase records at ${path.relative(rootDir, outputPath)}.`);

function normalizePhrase(value) {
  const phrase = value.replace(/\s+/g, ' ').trim().toLowerCase();

  return phraseCorrections[phrase] || phrase;
}

async function fileExists(filePath) {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}
