// Fragman için oyuncu kaydı: İngilizce, tüm bölümler geçilmiş, ağaçlar orta-üst kademede.
const PARTS = ['usb', 'ssd', 'net', 'gpu', 'ram', 'cpu', 'sound', 'bios', 'psu', 'router', 'raid'];
const ids = PARTS.flatMap(p => [p, p + '2', p + '3']);
const TREES = ['scan', 'hunt', 'wall', 'bomb', 'heur', 'zap', 'sandbox', 'boost', 'cool', 'rail', 'rollback', 'sys'];
const cleared = {}, best = {};
ids.forEach((id, i) => { cleared[id] = true; best[id] = i % 4 === 0 ? 100 : 82 + (i * 7) % 17; });
const tree = {};
TREES.forEach((k, i) => { tree[k] = { l:4 + (i % 3), f1:i % 2 ? 'b' : 'a', f2:'a', f3:null, f4:null }; });
module.exports = {
  v:3, lang:'en', pts:2460, tree, cleared, best, muted:true, vib:false, shake:true, amb:false,
  ocUses:9, mk:4, mem:{ ctl:1, cap1:1, eff1:1 }, mkPart:{ usb:1 }, mkDay:'', benchBest:{ time:312, kills:1840, wave:11 },
};
