// AMS 演示：设置按店铺保存；达人画像、合作跟进与备注为本地演示数据。
const affiliatePage = (() => {
  const tabsA = pageTabs.联盟营销.split(' '),
    today = '2026-12-16'
  const b = (a, t, k = '', c = 'text') =>
    `<button type="button" class="${c}" data-ams="${a}" data-key="${k}">${t}</button>`
  const opt = (arr, v) =>
    arr
      .map(([k, t]) => `<option value="${esc(k)}" ${String(k) === String(v) ? 'selected' : ''}>${esc(t)}</option>`)
      .join('')
  const check = (id, on = false, n = 'item') =>
    `<input type="checkbox" name="${n}" value="${id}" ${on ? 'checked' : ''}>`
  const sum = (rows, k) => rows.reduce((n, r) => n + r[k], 0)
  const amount = (v) => fmtCur(v * rates[state.currency][1], state.currency)
  const bar = (x) => '<div class="filters toolbar">' + x + '</div>'
  const line = (x) => '<div class="amLine">' + x + '</div>'
  const date = (n) => '2026-' + day(-n).replace('/', '-')
  const validRate = (v) => v > 0 && v <= 100 && /^\d+(\.\d{1,2})?$/.test(v)
  const dims = ['店铺', '活动', '商品', '达人', '内容']
  const channels = ['社交媒体', '短视频', '直播']
  const colors = ['#6756db', '#148e82', '#d78031', '#4570ba', '#b55283', '#548455']
  const addD = (s, n) => new Date(Date.parse(s + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10)
  const daysBetween = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 864e5)
  // 类目最低佣金率：演示按新加坡站 2026-08-28 起口径（手机数码 / 电脑 / 相机 2%，其余 6%），各站点以当地政策为准。
  const minRate = (p) => (/手机与数码|3C数码/.test(p?.categoryName || '') ? 2 : 6)
  // 定向活动终止后进入 7 天尾期：D+7 00:00 前产生的订单仍计佣金。
  const TAIL_DAYS = 7
  const tailEnd = (c) => (c.closed && c.closedAt ? addD(c.closedAt, TAIL_DAYS) : '')
  // 确定性扰动：同一店铺、同一序号每次生成同样的样本，避免刷新后数据跳动。
  const hsh = (n, salt) => {
    const x = Math.sin((n + 1) * 12.9898 + (salt + 1) * 78.233) * 43758.5453
    return x - Math.floor(x)
  }
  const contentTypes = {
    短视频: ['测评短视频', '开箱短视频', '使用教程'],
    直播: ['开箱直播', '专场直播', '答疑直播'],
    社交媒体: ['选品清单', '图文种草', '好物合集'],
  }
  // 36 位达人演示档案：名称、主渠道、内容方向、粉丝（万）、近 30 天平均播放（万）、互动率（%）
  const partnerSeed = [
    ['Mia Finds', '短视频', '数码评测 · 音频设备', 8.6, 32.4, 6.8],
    ['Kai Studio', '直播', '直播开箱 · 智能穿戴', 12.2, 45.1, 5.2],
    ['Nora Daily', '社交媒体', '居家好物 · 日常分享', 4.7, 18.3, 7.4],
    ['Leo Select', '短视频', '户外装备 · 实测', 3.8, 14.2, 6.1],
    ['Ari Home', '直播', '家居生活 · 收纳', 6.2, 21.8, 4.9],
    ['June Lab', '社交媒体', '效率工具 · 办公', 5.9, 16.7, 6.5],
    ['Ben Tech', '短视频', '数码开箱 · 配件', 18.4, 62.0, 5.8],
    ['Chloe Living', '直播', '家居好物 · 厨房', 25.6, 88.5, 4.6],
    ['Daniel Deals', '社交媒体', '优惠清单 · 全品类', 33.1, 96.3, 3.9],
    ['Eva Style', '短视频', '女装穿搭 · 配饰', 11.3, 40.2, 6.2],
    ['Fit Max', '直播', '运动健身 · 户外', 7.4, 26.9, 5.5],
    ['Grace Finds', '社交媒体', '母婴用品 · 家庭', 2.9, 9.8, 7.1],
    ['Hugo Gadget', '短视频', '手机配件 · 充电', 5.2, 19.4, 6.4],
    ['Ivy Beauty', '直播', '美妆护肤 · 个护', 15.8, 54.6, 5.1],
    ['Jack Tools', '社交媒体', '工具耗材 · 维修', 2.4, 7.6, 6.9],
    ['Kira Pet', '短视频', '宠物用品 · 萌宠', 4.1, 15.8, 7.6],
    ['Liam Audio', '直播', '音频设备 · 影音', 9.7, 31.5, 4.8],
    ['Mona Travel', '社交媒体', '旅行装备 · 箱包', 3.3, 11.2, 6.3],
    ['Nick Outdoor', '短视频', '户外运动 · 露营', 6.8, 24.1, 5.9],
    ['Olivia Office', '直播', '办公效率 · 数码', 8.2, 27.3, 5.4],
    ['Paul Budget', '社交媒体', '平价好物 · 学生党', 12.6, 37.9, 6.0],
    ['Queen Home', '短视频', '家纺布艺 · 收纳', 3.6, 12.4, 6.6],
    ['Ryan Charge', '直播', '充电配件 · 移动电源', 2.1, 8.3, 5.7],
    ['Sara Cozy', '社交媒体', '居家香氛 · 布置', 1.8, 6.4, 7.2],
    ['Tom Gear', '短视频', '智能穿戴 · 手表', 14.9, 48.7, 5.3],
    ['Uma Kitchen', '直播', '厨房小电 · 炊具', 5.5, 20.3, 4.7],
    ['Vic Camera', '社交媒体', '摄影器材 · 数码相机', 2.7, 9.1, 6.8],
    ['Wanda Bag', '短视频', '箱包配饰 · 通勤', 4.4, 15.6, 6.4],
    ['Xander Toy', '直播', '玩具模型 · 潮玩', 3.1, 10.7, 6.0],
    ['Yuki Home', '社交媒体', '收纳整理 · 家居', 7.9, 25.4, 5.8],
    ['Zara Fit', '短视频', '运动服饰 · 瑜伽', 10.6, 35.8, 6.1],
    ['Amber Light', '直播', '灯具照明 · 氛围', 1.6, 5.9, 7.0],
    ['Bruno Sound', '社交媒体', '蓝牙音箱 · 音乐', 2.8, 8.8, 6.2],
    ['Cindy Tech', '短视频', '3C数码 · 充电器', 22.7, 71.4, 5.0],
    ['Dino Watch', '直播', '手表配饰 · 穿搭', 6.4, 22.6, 4.5],
    ['Elsa Notes', '社交媒体', '数码评测 · 选购指南', 1.9, 6.1, 7.8],
  ]
  const partners = partnerSeed.map((p, j) => ({
    id: 101 + j,
    name: p[0],
    channel: p[1],
    cat: p[2],
    fans: p[3],
    views: p[4],
    eng: p[5],
    tier: p[3] >= 20 ? '头部' : p[3] >= 8 ? '肩部' : p[3] >= 3 ? '腰部' : '成长',
    wish: 8 + ((j * 3) % 5) + '–' + (11 + ((j * 3) % 5)) + '%',
  }))
  const pmap = Object.fromEntries(partners.map((p) => [p.id, p]))
  const who = (id) => (pmap[id]?.name || '达人') + ' · ' + id
  const partnerId = (r) => +r.partner.split(' · ')[1]
  const avatar = (id) => {
    const pt = pmap[id]
    // 同一渠道同一色系，方便在列表里区分内容形态。
    const tone = colors[Math.max(0, channels.indexOf(pt?.channel))]
    return `<span class="amAvatar" style="--tone:${tone}">${esc(
      pt
        ? pt.name
            .split(' ')
            .map((s) => s[0])
            .join('')
        : '?',
    )}</span>`
  }
  const products = (i) => db.shopItems.filter((x) => x.shopIdx === i && x.status === '在售')
  const cur = (i) => siteCurrency[stores[i].code]
  const pStatuses = ['合作中', '已邀约', '历史合作', '待联系', '已暂停', '未合作']

  function partnerManaged(i) {
    return [101, 103, 105, 107, 110, 114, 118, 121].map((x) => ((x - 101 + i * 2) % 36) + 101)
  }
  function buildCampaigns(i) {
    const ps = products(i)
    if (!ps.length) return []
    const itemsOf = (list, rate) =>
      Object.fromEntries(ps.filter((_, j) => list.includes(j)).map((p) => [p.itemId, rate]))
    const cidOf = (n) => 'T' + (i + 1) + '-' + n
    return [
      {
        id: cidOf(1),
        name: '年末精选',
        start: '2026-11-20',
        end: '2026-12-31',
        message: '欢迎分享真实使用体验，优质内容将优先获得首页推荐',
        items: Object.fromEntries(ps.map((p, j) => [p.itemId, 10 + (j % 2)])),
        people: [],
      },
      {
        id: cidOf(2),
        name: '新品测评计划',
        start: '2026-12-01',
        end: '2026-12-31',
        message: '招募测评达人，重点展示开箱与真实使用场景',
        items: Object.fromEntries(ps.map((p, j) => [p.itemId, 12 - (j % 2)])),
        people: [],
      },
      {
        id: cidOf(3),
        name: '圣诞礼遇专场',
        start: '2026-12-20',
        end: '2027-01-05',
        message: '节日礼赠场景，突出包装与限时优惠',
        items: itemsOf([0, 1], 15),
        people: [108, 110, 114],
      },
      {
        id: cidOf(4),
        name: '双十二预热',
        start: '2026-11-25',
        end: '2026-12-10',
        message: '大促预热种草，强调价格与卖点',
        items: itemsOf([0, 1], 9),
        people: [],
      },
      {
        id: cidOf(5),
        name: '黑五好物节',
        start: '2026-11-01',
        end: '2026-11-30',
        message: '黑五限时折扣，欢迎比价与清单推荐',
        items: Object.fromEntries(ps.map((p) => [p.itemId, 12])),
        people: [],
      },
      {
        id: cidOf(6),
        name: '清仓专场',
        start: '2026-12-01',
        end: '2026-12-25',
        closed: true,
        // 已终止但仍在 7 天尾期内：尾期截至 2026-12-20（D+7 00:00 前订单仍计佣）。
        closedAt: '2026-12-13',
        message: '库存清理专场',
        items: itemsOf([0], 8),
        people: [103, 106],
      },
      {
        id: 'M' + (i + 1),
        name: '节日好物专场',
        managed: true,
        start: '2026-12-20',
        end: '2027-01-05',
        items: itemsOf([0], 12),
        people: [104, 105],
      },
    ]
  }
  // 每店 120 笔样本订单（30 天 × 4 笔），覆盖公开活动与在期定向活动，达人、商品、渠道按确定性规则分布。
  function buildOrders(i, open, campaigns) {
    const ps = products(i)
    if (!ps.length) return []
    const unit = rates[cur(i)][1]
    return Array.from({ length: 120 }, (_, n) => {
      const dayN = Math.floor(n / 4),
        dt = date(dayN),
        h1 = hsh(n, i),
        h2 = hsh(n, i + 7),
        h3 = hsh(n, i + 13),
        h4 = hsh(n, i + 19)
      const p = ps[Math.floor(h1 * ps.length) % ps.length],
        id = p.itemId
      const cand = []
      if (open[id]) cand.push({ plan: '公开活动', rate: open[id] })
      for (const c of campaigns)
        if (!c.managed && c.start <= dt && c.end >= dt && (!c.closed || (c.closedAt && dt <= tailEnd(c))) && c.items[id])
          cand.push({ plan: c.name + ' · ' + c.id, rate: c.items[id] })
      const pick = cand.length ? cand[Math.floor(h2 * cand.length) % cand.length] : { plan: '公开活动', rate: 10 }
      // 偏心分布：前段达人获得更多订单，尾部达人少量或没有订单，便于展示分层运营。
      const pt = partners[Math.floor(h3 * h3 * partners.length) % partners.length]
      const units = 1 + Math.floor(Math.min(0.999, h4) * 3),
        g = +((Math.min(...p.models.map((m) => m.price)) * units) / unit).toFixed(2),
        rate = pick.rate,
        status = dayN <= 1 ? '待核销' : h4 < 0.12 ? '已失效' : '已核销',
        origin = h3 < 0.25 ? 'ShopeeManaged' : 'Seller',
        clicks = 8 + Math.floor(hsh(n, i + 29) * 55)
      const confirmed = !(dayN === 0 && h1 < 0.4)
      // 归因：约 14% 为间接订单（按卖家直佣的 30% 计佣）；点击发生在首单前 1–6 天内，落在 7 天 last-click 窗口。
      const attrib = hsh(n, i + 33) < 0.14 ? 'Indirect' : 'Direct',
        click = addD(dt, -(1 + Math.floor(hsh(n, i + 37) * 6)))
      return {
        id: 'AM' + (i + 1) + (120000 + n),
        date: dt,
        shop: stores[i].name,
        item: p.name + ' · ' + id,
        partner: who(pt.id),
        channel: pt.channel,
        content: contentTypes[pt.channel][Math.floor(h4 * 3) % 3] + ' #' + (10 + (n % 27)),
        plan: pick.plan,
        rate,
        g,
        fee: +((g * rate * (attrib === 'Indirect' ? 0.3 : 1)) / 100).toFixed(2),
        attrib,
        click,
        status,
        clicks,
        units,
        confirmed,
        origin,
        bill: 'V' + (i + 1) + '-' + dt.slice(0, 7).replace('-', '') + (origin === 'Seller' ? 'S' : 'M'),
      }
    })
  }
  function seed(i) {
    const ps = products(i)
    const open = ps[0] ? { [ps[0].itemId]: 8, ...(ps.length > 2 ? { [ps[1].itemId]: 10 } : {}) } : {}
    const campaigns = buildCampaigns(i)
    const orders = buildOrders(i, open, campaigns)
    for (const c of campaigns) {
      if (c.people.length) continue
      const ids = [...new Set(orders.filter((r) => r.plan.endsWith(' · ' + c.id)).map(partnerId))]
      c.people = ids.length ? ids.slice(0, 8) : [101, 102, 104, 106]
    }
    return {
      seen: ps.map((p) => p.itemId),
      open: { ...open },
      auto: 0,
      stars: [101],
      log: [],
      orders,
      campaigns,
      periods: Object.fromEntries(
        Object.keys(open).map((id) => [id, { start: '2026-11-01', end: '2026-12-20', cid: 'OC-' + id }]),
      ),
      managed: partnerManaged(i),
      pstate: {},
      pnotes: {},
      jobs: [],
      schema: 5,
    }
  }
  function init() {
    let first = !db.ams
    db.ams ??= {}
    const off = db.disabled || []
    for (const s of stores) {
      // 待授权店铺不进入联盟营销数据范围；模拟授权后再次进入会按最新商品补齐。
      if (off.includes(s.i)) {
        if (db.ams[s.i]) delete db.ams[s.i]
        continue
      }
      let d = db.ams[s.i]
      if (!d) d = db.ams[s.i] = seed(s.i)
      if (!d.schema || d.schema < 4) {
        // v4：扩充为 120 笔订单 / 7 个定向活动 / 36 位达人档案；保留收藏、操作记录、跟进备注与用户自建活动。
        const old = d,
          fresh = seed(s.i),
          seedIds = new Set(fresh.campaigns.map((c) => c.id)),
          userCamps = (old.campaigns || []).filter((c) => !seedIds.has(c.id) && !/^[TM]\d+$/.test(c.id))
        fresh.campaigns.push(...userCamps)
        fresh.stars = [...new Set([...(old.stars || []), ...fresh.stars])]
        fresh.log = old.log || []
        fresh.jobs = old.jobs || []
        fresh.auto = old.auto || 0
        fresh.pstate = old.pstate || {}
        fresh.pnotes = old.pnotes || {}
        fresh.seen = [...new Set([...(old.seen || []), ...fresh.seen])]
        if (old.open && old.schema)
          for (const [id, rate] of Object.entries(old.open)) {
            if (fresh.seen.includes(+id)) {
              fresh.open[id] = rate
              if (old.periods?.[id]) fresh.periods[id] = old.periods[id]
            }
          }
        fresh.schema = 4
        db.ams[s.i] = d = fresh
        first = true
      }
      if (d.schema < 5) {
        // v5：清仓样本改为「终止中 · 尾期计佣」；订单补归因类型（间接按直佣 30%）与点击日，重算佣金。
        for (const c of d.campaigns) if (c.closed && !c.closedAt && /^T\d+-6$/.test(c.id)) c.closedAt = '2026-12-13'
        for (const r of d.orders) {
          if (!r.attrib) r.attrib = hsh(+r.id.slice(-3), s.i + 33) < 0.14 ? 'Indirect' : 'Direct'
          if (!r.click) r.click = addD(r.date, -(1 + Math.floor(hsh(+r.id.slice(-3), s.i + 37) * 6)))
          r.fee = +((r.g * r.rate * (r.attrib === 'Indirect' ? 0.3 : 1)) / 100).toFixed(2)
        }
        d.schema = 5
        save()
      }
      d.jobs ??= []
      d.managed ??= partnerManaged(s.i)
      d.periods ??= {}
      d.pstate ??= {}
      d.pnotes ??= {}
      d.stars ??= []
      if (!d.schema) d.schema = 5
      for (const r of d.orders) {
        r.partnerId = partnerId(r)
        const cat = db.shopItems.find((p) => p.shopIdx === s.i && p.itemId === +r.item.split(' · ').at(-1))?.categoryName || '其他'
        ;[r.l1, r.l2, r.l3] = cat.split(/\s*\/\s*/)
        r.type = r.plan === '公开活动' ? '公开活动' : '定向活动'
        r.pay =
          r.status !== '已核销'
            ? '未扣款'
            : r.origin === 'ShopeeManaged'
              ? '线下结算'
              : hsh(+r.id.slice(-3), s.i + 40) < 0.72
                ? '已扣款'
                : '待扣款'
        r.method =
          r.pay === '已扣款'
            ? ['订单托管', '卖家钱包', 'AMS 额度'][Math.floor(hsh(+r.id.slice(-3), s.i + 50) * 3) % 3]
            : r.pay === '线下结算'
              ? '线下结算'
              : '—'
        r.buyer = hsh(+r.id.slice(-3), s.i + 60) < 0.55 ? '新客' : '老客'
        r.orderState = !r.confirmed ? '未付款' : r.status === '已失效' ? '已取消' : r.status === '待核销' ? '处理中' : '已完成'
        const dayN = daysBetween(r.date, today)
        r.completed = dayN >= 2 && r.status !== '待核销' ? date(dayN - 1) : ''
        r.converted = r.completed ? date(Math.max(0, dayN - 2)) : ''
        r.charged = r.pay === '已扣款' ? date(Math.max(0, dayN - 3)) : ''
      }
      for (const p of products(s.i))
        if (!d.seen.includes(p.itemId)) {
          d.seen.push(p.itemId)
          if (d.auto) {
            d.open[p.itemId] = d.auto
            d.log.unshift('新品自动加入 · ' + p.itemId + ' · ' + d.auto + '%')
          }
          save()
        }
    }
    if (first) save()
  }
  let i = -1,
    q = '',
    filter = '',
    dim = 2,
    pgStore = {},
    reportRows = [],
    context = '',
    drill = null,
    attrib = ''
  const data = () => db.ams[i]
  // 跨店（全部店铺）模式：聚合当前范围已授权店铺；AMS 接口为店铺级，跨店视图只读聚合，写操作点「进入店铺」下钻。
  const allD = () =>
    scoped().map((s) => ({
      s,
      d: db.ams[s.i] || { orders: [], campaigns: [], open: {}, periods: {}, stars: [], managed: [], pstate: {}, pnotes: {}, jobs: [], log: [] },
    }))
  const allOrders = () => allD().flatMap((x) => x.d.orders)
  const allCampaigns = () => allD().flatMap((x) => x.d.campaigns.map((c) => ({ c, s: x.s, d: x.d })))
  const pname = (si, id) => esc(db.shopItems.find((p) => p.shopIdx === si && p.itemId === +id)?.name || id)
  // 顶部周期按日期过滤（样本每天 4 笔，不再按下标截取）。
  const orders = () => (i === -1 ? allOrders() : data().orders).filter((r) => r.date > date(state.days))
  const phase = (c) => {
    if (c.status) return c.status
    if (c.closed) return tailEnd(c) && today <= tailEnd(c) ? '终止中' : '已终止'
    return c.start > today ? '未开始' : c.end < today ? '已结束' : '进行中'
  }
  const match = (x) => String(x).toLowerCase().includes(q.toLowerCase())
  const good = (rs) => rs.filter((r) => r.status !== '已失效')
  const gross = (rs) => sum(good(rs), 'g')
  const fee = (rs) => sum(good(rs), 'fee')
  const ratio = (a, b) => (b ? ((100 * a) / b).toFixed(1) + '%' : '—')
  const pending = (rs) => rs.filter((r) => r.status === '待核销')
  function stats(rs) {
    const ok = good(rs),
      clicks = sum(rs, 'clicks'),
      g = sum(ok, 'g'),
      f = sum(ok, 'fee'),
      validated = sum(
        ok.filter((r) => r.status === '已核销'),
        'fee',
      )
    return {
      g,
      f,
      orders: rs.length,
      valid: ok.length,
      clicks,
      conv: clicks ? rs.length / clicks : 0,
      aov: ok.length ? g / ok.length : 0,
      roas: f ? g / f : 0,
      rate: g ? f / g : 0,
      validated,
      valRate: f ? validated / f : 0,
      pending: sum(pending(rs), 'fee'),
      invalid: rs.length - ok.length,
      confirmed: rs.filter((r) => r.confirmed).length,
    }
  }
  const cmpTag = (curV, prevV, pp = false) => {
    if (prevV == null || !Number.isFinite(prevV)) return '<span class="amDelta flat">环比 —</span>'
    const v = pp ? (curV - prevV) * 100 : prevV ? (100 * (curV - prevV)) / prevV : null
    if (v == null || !Number.isFinite(v)) return '<span class="amDelta flat">环比 —</span>'
    return `<span class="amDelta ${v > 0 ? 'up' : v < 0 ? 'down' : 'flat'}">环比 ${v > 0 ? '↑' : v < 0 ? '↓' : ''}${Math.abs(v).toFixed(1)}${pp ? 'pp' : '%'}</span>`
  }
  const kpi = (label, value, delta, note = '') =>
    `<div class="amKpi"><small>${label}</small><strong>${value}</strong>${delta}${note ? `<em>${note}</em>` : ''}</div>`
  function metrics(rs) {
    const ok = rs.filter((r) => r.status !== '已失效')
    return cards([
      ['有效及待核销成交', amount(sum(ok, 'g'))],
      ['归因订单', rs.length + ' 笔'],
      ['预估佣金（含已核销）', amount(sum(ok, 'fee'))],
      ['已核销佣金', amount(sum(ok.filter((r) => r.status === '已核销'), 'fee'))],
    ])
  }
  // —— 分页：每个分页块独立记录页码与每页条数；默认每页 5 条，切换后回到第 1 页 ——
  const PAGES = { open: [5, 10, 20, 50], targeted: [5, 10, 20], partners: [6, 9, 18, 36], list: [5, 10, 20, 50], overview: [5, 10, 20] }
  const pgOf = (key = '') => (pgStore[key] ||= { p: 1, s: 0 })
  const splitPg = (k = '') => {
    const j = String(k).lastIndexOf(':')
    return j < 0 ? ['', String(k)] : [k.slice(0, j), k.slice(j + 1)]
  }
  const pgKey = (key, v) => (key ? key + ':' + v : String(v))
  function slicePage(rows, def = 'list', key = '') {
    const st = pgOf(key),
      sizes = PAGES[def] || PAGES.list,
      size = sizes.includes(st.s) ? st.s : sizes[0],
      pages = Math.max(1, Math.ceil(rows.length / size))
    st.p = Math.min(Math.max(1, st.p), pages)
    return {
      rows: rows.slice((st.p - 1) * size, st.p * size),
      total: rows.length,
      size,
      pages,
      from: rows.length ? (st.p - 1) * size + 1 : 0,
      to: Math.min(rows.length, st.p * size),
    }
  }
  function pager(total, def = 'list', unit = '条', key = '') {
    if (!total) return ''
    const sizes = PAGES[def] || PAGES.list,
      st = pgOf(key),
      size = sizes.includes(st.s) ? st.s : sizes[0],
      pages = Math.max(1, Math.ceil(total / size)),
      page = Math.min(Math.max(1, st.p), pages)
    st.p = page
    const nums = []
    for (let p = 1; p <= pages; p++) {
      if (pages > 7 && p > 1 && p < pages && Math.abs(p - page) > 1) {
        if (nums.at(-1) !== '…') nums.push('…')
        continue
      }
      nums.push(p)
    }
    return (
      `<div class="amPager" role="navigation" aria-label="分页"><span class="amPgInfo">共 <b>${total}</b> ${unit} · 第 <b>${(page - 1) * size + 1}–${Math.min(total, page * size)}</b> ${unit}</span>` +
      `<div class="amPgNums">${b('prev', '‹', key, 'amPgBtn' + (page <= 1 ? ' disabled' : ''))}${nums
        .map((n) => (n === '…' ? '<span class="amPgDots">…</span>' : b('page', n, pgKey(key, n), 'amPgBtn' + (n === page ? ' on' : ''))))
        .join('')}${b('next', '›', key, 'amPgBtn' + (page >= pages ? ' disabled' : ''))}</div>` +
      `<div class="amPgSize"><span>每页</span>${sizes.map((n) => b('size', n, pgKey(key, n), 'amPgSz' + (n === size ? ' on' : ''))).join('')}</div></div>`
    )
  }
  function list(head, body, def = 'list') {
    if (!body.length) return empty('暂无匹配记录　' + b('reset', '清除筛选'))
    const pg = slicePage(body, def)
    return panel(head, pg.rows) + pager(body.length, def)
  }
  function search(label, opts = []) {
    return bar(
      `<input id="amQ" aria-label="搜索" placeholder="${label}" value="${esc(q)}">` +
        (opts.length
          ? `<select id="amStatus" aria-label="状态">${opt(
              ['全部', ...opts].map((x) => [x === '全部' ? '' : x, x]),
              filter,
            )}</select>`
          : '') +
        b('search', '查询', '', 'primary') +
        b('reset', '重置'),
    )
  }
  function groups(rs, key) {
    const m = new Map()
    for (const r of rs) {
      const k = r[key]
      if (!m.has(k)) m.set(k, [])
      m.get(k).push(r)
    }
    return [...m].sort((a, b) => sum(b[1], 'g') - sum(a[1], 'g'))
  }
  const chooser = (id, items, v) => `<select id="${id}" aria-label="${items[0][1]}">${opt(items, v)}</select>`
  const segment = (action, labels, v) =>
    '<div class="segment">' + labels.map((t, j) => b(action, t, j, j === v ? 'active' : '')).join('') + '</div>'
  const box = (cls, html) => `<div class="${cls}">${html}</div>`
  const meter = (v, color = 'var(--accent)') =>
    `<div class="amMeter"><i style="width:${Math.max(0, Math.min(100, Number.isFinite(v) ? v : 0))}%;background:${color}"></i></div>`
  // 顶部汇总条：等宽单元格 + 分隔线，铺满整行
  const statBar = (items) =>
    '<div class="amStatBar card">' +
    items.map(([l, v, hint]) => `<div class="amStat"><small>${l}</small><b>${v}</b>${hint ? `<em>${hint}</em>` : ''}</div>`).join('') +
    '</div>'
  const pair = (l, r) => box('between amPair', '<span>' + l + '</span><strong>' + r + '</strong>')
  const product = (id) => db.shopItems.find((p) => p.shopIdx === i && p.itemId === +id)
  const productName = (id) => esc(product(id)?.name || id)
  const minRateOf = (id) => minRate(product(id))
  const catalog = () =>
    db.shopItems.filter((p) => p.shopIdx === i && (p.status === '在售' || data().open[p.itemId]))
  const rec = (id) => 9 + (id % 3)
  const suggest = (id) => rec(id) + '–' + (rec(id) + 3) + '%'
  const range = (id) => data().periods[id] || {}
  const cid = (id) => range(id).cid || 'OC-' + id
  const reason = (id, j) =>
    [
      true,
      !data().open[id],
      !!data().open[id] && data().open[id] < rec(id),
      !!range(id).end && range(id).end <= addD(today, 7),
    ][j]
  const idMatch = (id, name, limit) =>
    /^[\d,，\s]+$/.test(q) && q
      ? q
          .split(/[\s,，]+/)
          .slice(0, limit)
          .includes(String(id))
      : match(name + ' ' + id)
  const pStatusOf = (d, id) => {
    if (d.pstate?.[id]) return d.pstate[id]
    const cs = d.campaigns.filter((c) => c.people.includes(id))
    if (cs.some((c) => phase(c) === '进行中')) return '合作中'
    if (cs.some((c) => phase(c) === '未开始')) return '已邀约'
    if (cs.length) return '历史合作'
    return '未合作'
  }
  const pStatusCls = (st) => ({ 合作中: 'on', 已邀约: 'wait', 历史合作: 'past', 待联系: 'idle', 已暂停: 'off', 未合作: 'none' })[st] || 'none'
  let scope = 0,
    rank = '',
    source = 0,
    pChannel = '',
    pTier = '',
    pStatus = '',
    pSort = 'g',
    channel = '',
    kind = '',
    cycle = '',
    from = '',
    to = '',
    pay = '',
    origin = '',
    campaignDate = '',
    trend = 0,
    trendM = 0,
    asortKey = 'g',
    asortDir = true,
    back = null

  // —— 联盟概览：KPI 环比 + 趋势对比 + 转化漏斗 + 渠道 / 活动类型对比 + 达人 TOP + 活动排行 ——
  function overview(rs, cx) {
    const cross = !!cx,
      crossD = cross ? allD() : null,
      d = cross
        ? {
            orders: crossD.flatMap((x) => x.d.orders),
            campaigns: crossD.flatMap((x) => x.d.campaigns.map((c) => ({ ...c, shopName: x.s.name }))),
            stars: [...new Set(crossD.flatMap((x) => x.d.stars || []))],
          }
        : data(),
      left = cross
        ? crossD.reduce((n, x) => n + products(x.s.i).filter((p) => !x.d.open[p.itemId]).length, 0)
        : products(i).filter((x) => !d.open[x.itemId]).length,
      len = state.days,
      fromD = date(len - 1),
      prevTo = addD(fromD, -1),
      prevFrom = addD(prevTo, -(len - 1)),
      prevRs = d.orders.filter((r) => r.date >= prevFrom && r.date <= prevTo),
      s = stats(rs),
      prev = prevRs.length ? stats(prevRs) : null
    const kpis = [
      ['有效及待核销成交', amount(s.g), cmpTag(s.g, prev?.g), `${s.valid} 笔有效 · ${s.invalid} 笔失效`],
      ['预估佣金', amount(s.f), cmpTag(s.f, prev?.f), `佣金率 ${ratio(s.f, s.g)}`],
      ['成交 / 佣金', s.roas ? s.roas.toFixed(2) + ' 倍' : '—', cmpTag(s.roas, prev?.roas), '每 1 元佣金带来成交'],
      ['归因订单', s.orders + ' 笔', cmpTag(s.orders, prev?.orders), `下单转化率 ${ratio(s.orders, s.clicks)}`],
      ['点击', s.clicks.toLocaleString('en-US'), cmpTag(s.clicks, prev?.clicks), '归因订单关联点击'],
      ['下单转化率', ratio(s.orders, s.clicks), cmpTag(s.conv, prev?.conv, true), '订单 / 点击'],
      ['客单价', amount(s.aov), cmpTag(s.aov, prev?.aov), '有效成交 / 有效订单'],
      ['核销率', ratio(s.validated, s.f), cmpTag(s.valRate, prev?.valRate, true), `已核销 ${amount(s.validated)}`],
    ]
    const dayList = Array.from({ length: len }, (_, j) => addD(fromD, j)),
      prevDayList = Array.from({ length: len }, (_, j) => addD(prevFrom, j)),
      mapBy = (rows) => {
        const m = new Map()
        for (const r of rows) {
          if (!m.has(r.date)) m.set(r.date, [])
          m.get(r.date).push(r)
        }
        return m
      },
      curMap = mapBy(rs),
      prevMap = mapBy(prevRs),
      tm = [
        { f: (rr) => gross(rr), fmt: amount, name: '成交额' },
        { f: (rr) => fee(rr), fmt: amount, name: '佣金' },
        { f: (rr) => rr.length, fmt: (v) => v + ' 笔', name: '订单' },
        { f: (rr) => sum(rr, 'clicks'), fmt: (v) => v.toLocaleString('en-US') + ' 次', name: '点击' },
      ][trend]
    chartDays = {}
    const curVals = dayList.map((dd) => tm.f((chartDays[dd] = curMap.get(dd) || []))),
      prevVals = prev ? prevDayList.map((dd) => tm.f(prevMap.get(dd) || [])) : null,
      maxV = Math.max(1, ...curVals, ...(prevVals || [])),
      X = (j) => (j * 600) / Math.max(1, len - 1),
      Y = (v) => 154 - (140 * v) / maxV,
      pts = curVals.map((v, j) => X(j).toFixed(1) + ',' + Y(v).toFixed(1)).join(' '),
      prevPts = prevVals ? prevVals.map((v, j) => X(j).toFixed(1) + ',' + Y(v).toFixed(1)).join(' ') : ''
    const graph =
      `<svg class="amGraph" viewBox="-8 0 616 166" preserveAspectRatio="none"><defs><linearGradient id="amFade" x2="0" y2="1"><stop stop-color="#7666ee" stop-opacity=".24"/><stop offset="1" stop-color="#7666ee" stop-opacity="0"/></linearGradient></defs>` +
      [14, 84, 154].map((y) => `<path d="M0 ${y}H600" stroke="#e2e6f1" stroke-dasharray="4 4"/>`).join('') +
      (prevPts ? `<polyline points="${prevPts}" stroke="#b9c0d6" fill="none" stroke-width="2" stroke-dasharray="5 4"><title>上期${tm.name}</title></polyline>` : '') +
      `<polygon points="0,154 ${pts} 600,154" fill="url(#amFade)"/><polyline points="${pts}" stroke="#6555db" fill="none" stroke-width="3" stroke-linejoin="round"/>` +
      dayList
        .map((dd, j) => {
          const rr = curMap.get(dd) || []
          return `<circle tabindex="0" role="button" aria-label="${dd} 明细" data-ams="day" data-key="${dd}" cx="${X(j).toFixed(1)}" cy="${Y(curVals[j]).toFixed(1)}" r="5" stroke="white" stroke-width="2" fill="${rr.some((r) => r.status === '已失效') ? '#bd7240' : '#6555db'}"><title>${dd} · ${tm.fmt(curVals[j])} · ${rr.length} 笔</title></circle>`
        })
        .join('') +
      '</svg>'
    const curTotal = tm.f(rs),
      prevTotal = prev ? tm.f(prevRs) : null
    const trendCard =
      section(
        '推广趋势',
        box('between', `<div class="amHero">${tm.fmt(curTotal)}</div>${cmpTag(curTotal, prevTotal)}`) +
          `<small>${tm.name} · 实线本期 / 虚线上期${prev ? '' : '（无上期数据）'} · 单日最高 ${tm.fmt(maxV)}${trend < 2 ? ' · 橙点=当日含失效订单' : ''}</small>` +
          graph +
          pair(day(1 - len), day(0)),
        segment('trend', ['成交额', '佣金', '订单', '点击'], trend),
      )
    const liveCs = d.campaigns.filter((c) => phase(c) === '进行中').sort((x, y) => x.end.localeCompare(y.end)),
      nearest = liveCs[0],
      leftDays = nearest ? daysBetween(today, nearest.end) : 0
    const tasks = [
      ['公开推广', left + ' 件商品待加入', b('go', '选品 →', 1)],
      [
        '定向合作',
        liveCs.length + ' 个进行中 · ' + d.campaigns.filter((c) => phase(c) === '未开始').length + ' 个未开始',
        b('go', '看排期 →', 2),
      ],
      [
        '最近结束',
        nearest
          ? (cross ? esc(nearest.shopName) + ' · ' : '') + esc(nearest.name) + ' · ' + nearest.end + (leftDays >= 0 ? '（剩 ' + leftDays + ' 天）' : '')
          : '暂无进行中活动',
        b('go', '排期 →', 2),
      ],
      ['联盟伙伴', d.stars.length + ' 位已收藏', b('go', '达人库 →', 3)],
      ['佣金核对', pending(rs).length + ' 笔待核销', b('pending', '查订单 →')],
    ]
    const steps = [
      ['点击', s.clicks],
      ['归因下单', s.orders],
      ['订单确认', s.confirmed],
      ['核销有效', good(rs).filter((r) => r.status === '已核销').length],
    ]
    const fMax = steps[0][1] || 1
    const funnel =
      `<div class="amFunnel">${steps
        .map(([t, v], j) => {
          const w = Math.max(4, (100 * Math.log10(v + 1)) / Math.log10(fMax + 1))
          return `<div class="amFunnelRow"><span>${t}</span><div class="amFunnelBar"><i style="width:${w.toFixed(1)}%;background:${colors[j]}"></i></div><b>${v.toLocaleString('en-US')}</b><small>${j ? ratio(v, steps[j - 1][1]) : '—'}</small></div>`
        })
        .join('')}</div><small class="amSub">整体点击 → 核销转化 ${ratio(steps[3][1], steps[0][1])}；每步为相对上一环节的比例</small>`
    const chHtml = channels
      .map((ch, j) => {
        const cs = stats(rs.filter((r) => r.channel === ch))
        return `<div class="amChRow"><div class="between"><b>${ch}</b><span>${amount(cs.g)} · ${ratio(cs.g, s.g)}</span></div>${meter(cs.g ? (100 * cs.g) / s.g : 0, colors[j])}<small>${cs.orders} 笔归因 · 点击 ${cs.clicks} · 转化 ${ratio(cs.orders, cs.clicks)} · 佣金 ${amount(cs.f)}</small></div>`
      })
      .join('')
    // 公开活动 vs 定向活动：各类型成交、占比、佣金与转化并排对比
    const vsRow = (t, cs, tone) =>
      box(
        'amVSRow',
        `<div class="between"><b>${t}</b><span>成交占比 <b>${ratio(cs.g, s.g)}</b></span></div>` +
          `<div class="amVSVal">${amount(cs.g)}</div>` +
          meter(cs.g ? (100 * cs.g) / s.g : 0, tone) +
          `<div class="amVSGrid"><div><small>预估佣金</small><b>${amount(cs.f)}</b></div><div><small>归因订单</small><b>${cs.orders} 笔</b></div><div><small>下单转化率</small><b>${ratio(cs.orders, cs.clicks)}</b></div><div><small>成交 / 佣金</small><b>${cs.roas ? cs.roas.toFixed(2) + ' 倍' : '—'}</b></div></div>`,
      )
    const planCompare =
      vsRow('公开活动', stats(rs.filter((r) => r.plan === '公开活动')), '#6555db') +
      vsRow('定向活动', stats(rs.filter((r) => r.plan !== '公开活动')), '#148e82')
    // 达人贡献排行榜：全部有有效成交的达人，按成交额排序，分页（默认每页 5 位）
    const topP = groups(good(rs), 'partner')
      .map(([k, a]) => ({ k, id: partnerId(a[0]), g: gross(a), n: a.length }))
      .sort((x, y) => y.g - x.g)
    const pgLead = slicePage(topP, 'overview', 'ovLead')
    const leaderHtml = topP.length
      ? pgLead.rows
          .map((x) => box('amLeader', avatar(x.id) + b('profile', esc(x.k.split(' · ')[0]), x.id) + `<small class="amLeaderN">${x.n} 笔</small>` + meter((100 * x.g) / s.g) + `<b>${amount(x.g)}</b>`))
          .join('') + pager(topP.length, 'overview', '位达人', 'ovLead')
      : '<small>本期暂无有效转化，可尝试提高佣金率或发起定向合作</small>'
    const phRank = { 进行中: 0, 未开始: 1, 已结束: 2, 终止中: 3, 已终止: 4, 长期: 5 }
    const rankRows = [
      ...d.campaigns.map((c) => ({ id: c.id, name: c.name, shopName: c.shopName || '', ph: phase(c), rr: rs.filter((r) => r.plan.endsWith(' · ' + c.id)) })),
      { id: '公开活动', name: cross ? '公开活动（跨店全部已加入商品）' : '公开活动（全部已加入商品）', ph: '长期', rr: rs.filter((r) => r.plan === '公开活动') },
    ].sort((x, y) => gross(y.rr) - gross(x.rr) || x.rr.length - y.rr.length || (phRank[x.ph] ?? 9) - (phRank[y.ph] ?? 9))
    const pgRank = slicePage(rankRows, 'overview', 'ovRank')
    const rankTable = rankRows.length
      ? table(
          ['活动', ...(cross ? ['店铺'] : []), '状态', '归因订单', '成交', '预估佣金', '成交占比', '操作'],
          pgRank.rows.map((x) => [
            esc(x.name) + '<small>' + x.id + '</small>',
            ...(cross ? [esc(x.shopName || '—')] : []),
            status(x.ph, !['进行中', '未开始'].includes(x.ph)),
            x.rr.length,
            `<b>${amount(gross(x.rr))}</b>`,
            amount(fee(x.rr)),
            ratio(gross(x.rr), s.g),
            b('campaignOrders', '查看订单', x.id),
          ]),
        ) + pager(rankRows.length, 'overview', '个活动', 'ovRank')
      : empty('本期暂无活动')
    // 跨店概览额外给出「店铺表现排行」，单店下钻入口保留在每行右侧。
    let shopRankSec = ''
    if (cross) {
      const shopRows = crossD
        .map((x) => {
          const rr = rs.filter((r) => r.shop === x.s.name)
          return { s: x.s, d: x.d, st: stats(rr), open: Object.keys(x.d.open).length, live: x.d.campaigns.filter((c) => phase(c) === '进行中').length }
        })
        .sort((a, b) => b.st.g - a.st.g)
      const pgS = slicePage(shopRows, 'overview', 'allShops')
      shopRankSec = section(
        '店铺表现排行（本期）',
        shopRows.length
          ? table(
              ['店铺 / 站点', '公开推广', '定向活动', '归因订单', '成交', '预估佣金', '成交 / 佣金', '核销率', '操作'],
              pgS.rows.map((x) => [
                `<b>${esc(x.s.name)}</b><small>${x.s.code} · ${esc(x.s.owner || '—')}${x.s.type ? ' · ' + x.s.type : ''}</small>`,
                `${x.open} / ${products(x.s.i).length}`,
                `${x.live} 进行中 / ${x.d.campaigns.length}`,
                x.st.orders + ' 笔',
                `<b>${amount(x.st.g)}</b>`,
                amount(x.st.f),
                x.st.roas ? x.st.roas.toFixed(2) + ' 倍' : '—',
                ratio(x.st.validated, x.st.f),
                b('pickShop', '进入店铺 →', x.s.i),
              ]),
            ) + pager(shopRows.length, 'overview', '家店铺', 'allShops')
          : empty('当前范围暂无店铺'),
        '<small>按有效成交排序 · AMS 为店铺级口径，点「进入店铺」查看该店公开 / 定向 / 效果 / 账单</small>',
      )
    }
    return (
      box('amKpis', kpis.map(([l, v, dl, note]) => kpi(l, v, dl, note)).join('')) +
      box('amGrid', trendCard + section('今日待办', tasks.map(([t, v, a]) => box('between amTodo', `<div><b>${t}</b><small>${v}</small></div>` + a)).join(''))) +
      box('amGrid', section('转化漏斗', funnel) + section('渠道表现', chHtml || '<small>本期暂无渠道数据</small>')) +
      box('amGrid', section('达人贡献排行榜', leaderHtml, b('go', '效果分析 →', 4)) + section('公开活动 vs 定向活动', planCompare, `<small>本期有效成交合计 ${amount(s.g)}</small>`)) +
      section('活动表现排行（本期）', rankTable, `<small>共 ${rankRows.length} 个活动（公开活动 + 定向活动）· 按本期有效成交排序</small>`) +
      shopRankSec
    )
  }

  function openView() {
    const d = data(),
      ps = catalog(),
      on = ps.filter((p) => d.open[p.itemId]).length
    const choices = ['全部商品', '新增机会', '建议提佣', '建议延长']
    const stat = (p) => stats(orders().filter((r) => r.plan === '公开活动' && r.item.endsWith(' · ' + p.itemId)))
    const listP = ps.filter(
      (p) =>
        idMatch(p.itemId, p.name, 50) &&
        (!filter || filter === (d.open[p.itemId] ? '已加入' : '未加入')) &&
        (!scope || reason(p.itemId, scope)),
    )
    if (rank)
      listP.sort((a, b) => {
        const sa = stat(a),
          sb = stat(b),
          ra = d.open[a.itemId],
          rb = d.open[b.itemId]
        if (rank === 'sales') return sb.g - sa.g
        if (rank === 'orders') return sb.orders - sa.orders
        if (rank === 'conv') return sb.conv - sa.conv
        // 佣金排序只比较已加入商品，未加入（无佣金）统一放最后。
        if (!ra || !rb) return (ra ? 0 : 1) - (rb ? 0 : 1)
        return (rank === 'low' ? 1 : -1) * (ra - rb)
      })
    const pub = stats(orders().filter((r) => r.plan === '公开活动'))
    return (
      statBar([
        ['公开推广覆盖', `${on} / ${ps.length}`, meter((100 * on) / ps.length) + '件在售商品已加入公开推广'],
        ['本期公开成交', amount(pub.g), `${pub.orders} 笔 · 转化 ${ratio(pub.orders, pub.clicks)}`],
        ['公开预估佣金', amount(pub.f), `成交 / 佣金 ${pub.roas ? pub.roas.toFixed(2) + ' 倍' : '—'}`],
        ['店铺建议佣金率', `${8 + (i % 3)}–${12 + (i % 3)}%`, '按类目与毛利测算'],
      ]) +
      box(
        'between amTools',
        bar(
          segment(
            'scope',
            choices.map((x, j) => x + ' ' + ps.filter((p) => !j || reason(p.itemId, j)).length),
            scope,
          ) +
            chooser(
              'amSort',
              [
                ['', '默认排序'],
                ['sales', '成交从高到低'],
                ['orders', '订单从多到少'],
                ['conv', '转化率从高到低'],
                ['high', '佣金从高到低'],
                ['low', '佣金从低到高'],
              ],
              rank,
            ),
        ) +
          line(
            b('auto', '新品自动加入 · ' + (d.auto ? d.auto + '%' : '关'), '', '') +
              b('whole', '全店操作', '', 'primary') +
              b('tasks', '批量任务 ' + d.jobs.length) +
              b('log', '操作记录'),
          ),
      ) +
      box(
        'between amTools',
        search('商品名 / 多个 ID 用逗号分隔', ['已加入', '未加入']) +
          bar(b('rate', '批量加入 / 调佣', '', 'primary') + b('remove', '批量移除', '', '')),
      ) +
      list(
        [
          '<input type="checkbox" id="amAll" aria-label="全选本页">',
          '商品 / 售价',
          '联盟成交',
          '预估佣金',
          '当前 / 建议佣金',
          '推广周期',
          '状态',
          '操作',
        ],
        listP.map((p) => {
          const id = p.itemId,
            r = d.open[id],
            v = range(id),
            st = stat(p)
          return [
            check(id),
            `<div class="prodCell"><span class="thumb has">${icon('Box', 18)}</span><div><b>${esc(p.name)}</b><small>${id} · ${fmtCur(Math.min(...p.models.map((m) => m.price)), cur(i))} 起</small></div></div>`,
            `<b>${amount(st.g)}</b><small>${st.orders} 笔 · 点击 ${st.clicks} · 转化 ${ratio(st.orders, st.clicks)}</small>`,
            amount(st.f) + `<small>${st.g ? '佣金率 ' + ratio(st.f, st.g) : '—'}</small>`,
            `<b>${r ? r + '%' : '—'}</b><small>最低 ${minRate(p)}% · 建议 ${suggest(id)}</small>`,
            r ? (v.start || '已生效') + '<small>至 ' + (v.end || '长期') + '</small>' : '—',
            status(
              p.status !== '在售'
                ? '已下架'
                : !r
                  ? '未加入'
                  : v.start > today
                    ? '未开始'
                    : v.end && v.end < today
                      ? '已结束'
                      : '推广中',
              !r,
            ) + (r ? '<small>' + cid(id) + '</small>' : ''),
            line(
              (p.status === '在售' ? b('rate', r ? '调整' : '加入', id) : '') + (r ? b('remove', '移除', id) : ''),
            ),
          ]
        }),
        'open',
      )
    )
  }
  function targeted() {
    const d = data(),
      campaignDateMatch = (c) => !campaignDate || (c.start <= campaignDate && c.end >= campaignDate)
    // 排期顺序：进行中 → 未开始（按开始日升序）→ 已结束 / 已终止（按开始日倒序）。
    const rankOf = (c) => ({ 进行中: 0, 未开始: 1 }[phase(c)] ?? 2)
    const cs = d.campaigns
      .filter(
        (c) =>
          (!q ||
            match(c.name + c.id) ||
            q.split(/[,，]/).includes(c.id) ||
            Object.keys(c.items).some((id) => match(id + productName(id)))) &&
          (!filter || phase(c) === filter) &&
          campaignDateMatch(c),
      )
      .sort(
        (a, b) =>
          rankOf(a) - rankOf(b) ||
          (rankOf(a) === 1 ? a.start.localeCompare(b.start) : b.start.localeCompare(a.start)),
      )
    const allOrders = d.orders
    const statAll = stats(allOrders.filter((r) => r.plan !== '公开活动')),
      liveN = d.campaigns.filter((c) => phase(c) === '进行中').length,
      waitN = d.campaigns.filter((c) => phase(c) === '未开始').length,
      doneN = d.campaigns.length - liveN - waitN
    const pg = slicePage(cs, 'targeted')
    const timeline = pg.rows
      .map((c) => {
        const live = ['进行中', '未开始'].includes(phase(c)),
          span = Math.max(1, daysBetween(c.start, c.end)),
          pct = Math.max(0, Math.min(100, (100 * daysBetween(c.start, today)) / span)),
          leftD = daysBetween(today, c.end),
          rates = Object.values(c.items),
          lo = Math.min(...rates),
          hi = Math.max(...rates),
          rr = allOrders.filter((r) => r.plan.endsWith(' · ' + c.id)),
          rs = stats(rr),
          used = c.budget ? (100 * rs.f) / c.budget : null
        return box(
          'amPlan card',
          box('amDate', '<small>' + c.start.slice(0, 4) + '</small><strong>' + c.start.slice(5).replace('-', '/') + '</strong>' + status(phase(c), !live)) +
          box(
            'amBody',
            box(
              'between',
              `<h3>${esc(c.name)} <small>${c.id} · ${c.managed ? '平台托管' : '卖家创建'}</small></h3>` +
                b('campaignOrders', '归因成交 ' + amount(rs.g) + ' · ' + rs.orders + ' 笔 →', c.id),
            ) +
              pair(c.start, c.end === '2999-12-31' ? '长期' : c.end + (phase(c) === '进行中' && leftD >= 0 ? '（剩 ' + leftD + ' 天）' : '')) +
              meter(c.closed ? 0 : pct, c.closed ? '#b9c0cf' : '#148e82') +
              line(
                `<b>${rates.length} 件商品</b> · ${c.people.length} 位达人　佣金 ${lo === hi ? lo + '%' : lo + '–' + hi + '%'}　预算 ${c.budget ? fmtCur(c.budget, cur(i)) : '不限'}${used != null ? '（已用 ' + used.toFixed(1) + '%）' : ''}`,
              ) +
              line(
                `<small>预估佣金 ${amount(rs.f)} · 成交/佣金 ${rs.roas ? rs.roas.toFixed(2) + ' 倍' : '—'} · 点击 ${rs.clicks} · 转化 ${ratio(rs.orders, rs.clicks)}</small>`,
              ) +
              (phase(c) === '终止中'
                ? line(`<small>已终止 · 尾期计佣至 ${tailEnd(c)}（D+7 00:00 前成交的订单仍计佣金，尾期结束后转「已终止」）</small>`)
                : '') +
              box(
                'between',
                box(
                  'amStack',
                  c.people
                    .slice(0, 6)
                    .map((id) => avatar(id))
                    .join(''),
                ) +
                  line(
                    c.managed
                      ? '<small>平台托管 · 仅列表信息</small>'
                      : b('detail', '详情', c.id) +
                          (live ? b('edit', '编辑', c.id) + b('end', '终止', c.id) : b('copy', '复制', c.id)),
                  ),
              ),
          ),
        )
      })
      .join('')
    return (
      statBar([
        ['活动总数', d.campaigns.length, '当前店铺全部定向活动'],
        ['进行中', liveN, `占全部 ${ratio(liveN, d.campaigns.length)}`],
        ['未开始', waitN, '按开始日排期'],
        ['已结束 / 已终止', doneN, '仅可查看或复制'],
        ['近 30 天定向成交', amount(statAll.g), `${statAll.orders} 笔 · 预估佣金 ${amount(statAll.f)}`],
      ]) +
      box(
        'between amTools',
        `<h3>合作排期 <small>${cs.length} 个活动</small></h3>` + b('create', '＋ 新建定向活动', '', 'primary'),
      ) +
      box(
        'between amTools',
        search('活动、商品名称或编号', [
          '进行中',
          '未开始',
          '已终止',
          '已结束',
          '草稿',
          '已暂停',
          '已取消',
          '终止中',
        ]) + `<label>查看日期 <input id="amDate" type="date" value="${campaignDate}"></label>`,
      ) +
      (timeline
        ? timeline + pager(cs.length, 'targeted', '个活动')
        : empty('没有符合条件的活动 ' + b('reset', '重置')))
    )
  }
  // —— 联盟伙伴（达人库）：画像指标、分层、合作状态、收藏与备注 ——
  function partnersView(rs) {
    const d = data(),
      labels = ['推荐达人', '平台已管理', '本地收藏']
    const rows = partners.map((pt) => {
      const rr = rs.filter((r) => r.partner === who(pt.id)),
        s = stats(rr)
      return { pt, rr, s }
    })
    const visible = rows.filter(({ pt }) => {
      const f = d.stars.includes(pt.id)
      if (source === 1 && !d.managed.includes(pt.id)) return false
      if (source === 2 && !f) return false
      if (filter && filter !== (f ? '已收藏' : '未收藏')) return false
      if (pChannel && pt.channel !== pChannel) return false
      if (pTier && pt.tier !== pTier) return false
      if (pStatus && pStatusOf(d, pt.id) !== pStatus) return false
      return q && /^[\d,，\s]+$/.test(q)
        ? idMatch(pt.id, '', 200)
        : match(pt.name + ' ' + pt.id + ' ' + pt.cat + ' ' + pt.channel)
    })
    const sorters = {
      g: (x, y) => y.s.g - x.s.g || y.s.orders - x.s.orders,
      orders: (x, y) => y.s.orders - x.s.orders || y.s.g - x.s.g,
      fee: (x, y) => y.s.f - x.s.f,
      conv: (x, y) => y.s.conv - x.s.conv,
      fans: (x, y) => y.pt.fans - x.pt.fans,
      eng: (x, y) => y.pt.eng - x.pt.eng,
    }
    visible.sort(sorters[pSort] || (() => 0))
    const pg = slicePage(visible, 'partners')
    const active = rows.filter(({ pt }) => pStatusOf(d, pt.id) === '合作中').length,
      invited = rows.filter(({ pt }) => pStatusOf(d, pt.id) === '已邀约').length,
      brought = new Set(rs.filter((r) => r.status !== '已失效').map(partnerId)).size
    const cards = pg.rows
      .map(({ pt, s }) => {
        const id = pt.id,
          f = d.stars.includes(id),
          st = pStatusOf(d, id)
        return box(
          'card amPartner',
          box(
            'between',
            line(
              avatar(id) + `<div><h3>${esc(pt.name)}</h3><small>ID ${id} · ${pt.channel} · ${pt.tier}达人</small></div>`,
            ) + `<span class="amPill ${pStatusCls(st)}">${st}</span>`,
          ) +
            box('amBio', esc(pt.cat) + (d.managed.includes(id) ? '　· 平台已管理' : '') + '　· 期望 ' + pt.wish) +
            box(
              'amNumbers',
              `<div><small>粉丝</small><b>${pt.fans} 万</b></div><div><small>平均播放</small><b>${pt.views} 万</b></div><div><small>互动率</small><b>${pt.eng}%</b></div>`,
            ) +
            box(
              'amNumbers amNumbers2',
              `<div><small>本店成交</small><b>${amount(s.g)}</b></div><div><small>归因订单</small><b>${s.orders}</b></div><div><small>下单转化率</small><b>${ratio(s.orders, s.clicks)}</b></div>`,
            ) +
            box('between', b('profile', '查看档案', id) + line(b('star', f ? '★ 已收藏' : '☆ 收藏', id) + b('invite', '定向合作', id, 'primary'))),
        )
      })
      .join('')
    return (
      statBar([
        ['达人库', partners.length, '平台推荐'],
        ['平台已管理', d.managed.length, '只读名单'],
        ['本地收藏', d.stars.length, '可随时邀约'],
        ['合作中 / 已邀约', `${active} / ${invited}`, '按定向活动推导'],
        ['本期出单达人', brought, `共 ${rs.length} 笔归因`],
      ]) +
      box(
        'between amTools',
        bar(
          segment('source', labels, source) +
            chooser('amPartnerCh', [['', '全部渠道'], ...channels.map((c) => [c, c])], pChannel) +
            chooser('amTier', [['', '全部分层'], ...['头部', '肩部', '腰部', '成长'].map((x) => [x, x])], pTier) +
            chooser('amPStatus', [['', '全部合作状态'], ...pStatuses.map((x) => [x, x])], pStatus) +
            chooser(
              'amPSort',
              [
                ['g', '按本店成交'],
                ['orders', '按归因订单'],
                ['conv', '按下单转化率'],
                ['fans', '按粉丝量'],
                ['eng', '按互动率'],
              ],
              pSort,
            ),
        ),
      ) +
      box('between amTools', search('名称 / 达人 ID / 类目', ['已收藏', '未收藏'])) +
      (cards ? box('amPeople', cards) + pager(visible.length, 'partners', '位达人') : empty('未匹配到达人 ' + b('reset', '重置')))
    )
  }

  const keys = ['shop', 'plan', 'item', 'partner', 'content']
  const periods = [
    ['', '跟随顶部周期'],
    ['Day', '最新一天'],
    ['Week', '上个自然周'],
    ['Month', '本月至今'],
    ['Last7d', '近 7 天'],
    ['Last30d', '近 30 天'],
  ]
  // 归因周期换算为演示日（2026-12-16，周三）下的自然区间；“上个自然周”取周一至周日。
  const weekRange = () => {
    const dow = new Date(today + 'T00:00:00Z').getUTCDay() || 7
    return [addD(today, -(dow + 6)), addD(today, -dow)]
  }
  const cycleBounds = (c) =>
    c === 'Week'
      ? weekRange()
      : c === 'Month'
        ? [today.slice(0, 8) + '01', today]
        : c === 'Day'
          ? [today, today]
          : c === 'Last7d'
            ? [addD(today, -6), today]
            : c === 'Last30d'
              ? [addD(today, -29), today]
              : [date(state.days - 1), today]
  const periodLabel = Object.fromEntries(periods.map(([k, t]) => [k, t]))
  function analysis() {
    const campaign = dim === 1,
      content = dim === 4
    const [fromD, toD] = cycleBounds(cycle)
    const len = Math.max(1, daysBetween(fromD, toD) + 1),
      prevTo = addD(fromD, -1),
      prevFrom = addD(prevTo, -(len - 1))
    const keep = (r) => campaign || ((!channel || r.channel === channel) && (!kind || r.confirmed))
    const srcOrders = i === -1 ? allOrders() : data().orders
    const a = srcOrders.filter((r) => r.date >= fromD && r.date <= toD && keep(r))
    const prevA = srcOrders.filter((r) => r.date >= prevFrom && r.date <= prevTo && keep(r))
    const options = content ? ['短视频', '直播'] : ['全部渠道', ...channels]
    const controls = bar(
      chooser('amCycle', periods, cycle) +
        (campaign
          ? ''
          : chooser(
              'amChannel',
              options.map((v) => [v === '全部渠道' ? '' : v, v]),
              channel,
            ) +
            chooser(
              'amKind',
              [
                ['', '下单订单'],
                ['confirmed', '已确认订单'],
              ],
              kind,
            )),
    )
    const group = campaign ? 'plan' : keys[dim]
    reportRows = campaign
      ? groups(
          a.map((r) => ({ ...r, by: r.plan === '公开活动' ? '公开 · ' + r.item : r.plan })),
          'by',
        ).filter(([k]) => match(k))
      : groups(a, group).filter(([k, v]) => match(k) || v.some((r) => match(r.item + ' ' + r.partner)))
    const sorters = {
      g: ([, r]) => gross(r),
      fee: ([, r]) => fee(r),
      orders: ([, r]) => r.length,
      clicks: ([, r]) => sum(r, 'clicks'),
      conv: ([, r]) => (sum(r, 'clicks') ? r.length / sum(r, 'clicks') : 0),
    }
    const sf = sorters[asortKey] || sorters.g
    reportRows.sort((x, y) => (asortDir ? -1 : 1) * (sf(x) - sf(y)) || gross(y[1]) - gross(x[1]))
    const rs = reportRows.flatMap((x) => x[1]),
      s = stats(rs),
      ps0 = prevA.length ? stats(prevA) : null,
      total = s.g
    const labels = ['店铺', '活动', '商品', '达人', '内容']
    chartRows = dim === 0 ? groups(rs, 'channel') : reportRows
    const graph = chartRows
      .slice(0, 6)
      .map(([name, r], j) =>
        box(
          'amRank',
          b('chart', esc(name), j) + meter((100 * gross(r)) / total, colors[j]) + `<b>${ratio(gross(r), total)}</b>`,
        ),
      )
      .join('')
    const nums =
      pair('有效及待核销成交', amount(total)) +
      pair('预估佣金', amount(s.f)) +
      pair('成交 / 佣金', s.f ? (total / s.f).toFixed(2) + ' 倍' : '—') +
      pair('客单价', amount(s.aov)) +
      pair('核销率', ratio(s.validated, s.f))
    // 自动洞察：从当前维度报表里挑出决策相关的几条结论。
    const insights = []
    if (reportRows[0]) insights.push(`成交最高：${esc(reportRows[0][0])}（${amount(gross(reportRows[0][1]))}，占 ${ratio(gross(reportRows[0][1]), total)}）`)
    const rated = reportRows.filter(([, r]) => sum(r, 'clicks') >= 30).sort((x, y) => y[1].length / sum(y[1], 'clicks') - x[1].length / sum(x[1], 'clicks'))
    if (rated[0]) insights.push(`转化最优：${esc(rated[0][0])}（下单转化率 ${ratio(rated[0][1].length, sum(rated[0][1], 'clicks'))}）`)
    if (rs.length) insights.push(`失效订单 ${s.invalid} 笔，占 ${ratio(s.invalid, s.orders)}，失效佣金 ${amount(sum(rs.filter((r) => r.status === '已失效'), 'fee'))}`)
    if (reportRows.length > 3)
      insights.push(`共 ${reportRows.length} 个${labels[dim]}维度项，前 3 项贡献 ${ratio(gross(reportRows.slice(0, 3).flatMap((x) => x[1])), total)}`)
    else if (reportRows.length > 1 && reportRows[1]) insights.push(`成交第二：${esc(reportRows[1][0])}（${amount(gross(reportRows[1][1]))}，占 ${ratio(gross(reportRows[1][1]), total)}）`)
    const tiles = [
      ['有效成交', amount(s.g), cmpTag(s.g, ps0?.g)],
      ['预估佣金', amount(s.f), cmpTag(s.f, ps0?.f)],
      ['归因订单', s.orders + ' 笔', cmpTag(s.orders, ps0?.orders)],
      ['下单转化率', ratio(s.orders, s.clicks), cmpTag(s.conv, ps0?.conv, true)],
    ]
    // 按日趋势：切换指标；点击柱子下钻当日归因订单。
    const dayMap = new Map()
    for (const r of a) {
      if (!dayMap.has(r.date)) dayMap.set(r.date, [])
      dayMap.get(r.date).push(r)
    }
    const daily = [...dayMap].sort((x, y) => x[0].localeCompare(y[0]))
    chartDays = {}
    for (const [dd, rr] of daily) chartDays[dd] = rr
    const mInfo = [
      { f: (rr) => gross(rr), fmt: amount, name: '成交额' },
      { f: (rr) => fee(rr), fmt: amount, name: '佣金' },
      { f: (rr) => rr.length, fmt: (v) => v + ' 笔', name: '订单' },
      { f: (rr) => sum(rr, 'clicks'), fmt: (v) => v.toLocaleString('en-US') + ' 次', name: '点击' },
    ][trendM]
    const dayVals = daily.map(([, rr]) => mInfo.f(rr)),
      dayMax = Math.max(1, ...dayVals)
    const bars = daily
      .map(
        ([dd, rr], j) =>
          `<button type="button" data-ams="day" data-key="${dd}" style="height:${Math.max(4, (100 * dayVals[j]) / dayMax).toFixed(1)}%" title="${dd} · ${mInfo.fmt(dayVals[j])} · ${rr.length} 笔" aria-label="${dd} ${mInfo.name} ${mInfo.fmt(dayVals[j])}"></button>`,
      )
      .join('')
    const trendCard = daily.length
      ? box(
          'card amTrend',
          `<div class="between"><h3>按日${mInfo.name}趋势</h3>${segment('ametric', ['成交额', '佣金', '订单', '点击'], trendM)}</div>` +
            `<div class="amChart">${bars}</div>` +
            `<div class="between"><small>${daily[0][0]}</small><small>点击柱子查看当日转化订单 · 最高 ${mInfo.fmt(dayMax)}</small><small>${daily.at(-1)[0]}</small></div>`,
        )
      : ''
    const sortHead = (key, label) =>
      `<button type="button" class="amSortH${asortKey === key ? ' on' : ''}" data-ams="asort" data-key="${key}">${label}${asortKey === key ? (asortDir ? ' ↓' : ' ↑') : ''}</button>`
    return (
      box('between amTools', bar(segment('dim', labels, dim)) + controls) +
      box('amKpis', tiles.map(([l, v, dl]) => kpi(l, v, dl)).join('')) +
      box('amInsights', insights.map((x) => `<span class="amInsight">${x}</span>`).join('')) +
      box(
        'amGrid',
        section(
          dim === 0 ? '渠道成交贡献' : campaign ? '公开商品与定向活动贡献' : labels[dim] + '成交贡献',
          graph || '<small>当前条件无数据</small>',
          `<small>更新至 ${today} · ${cycle ? periodLabel[cycle] : state.days + ' 天'} · ${fromD} ~ ${toD}</small>`,
        ) + section('推广回报', nums),
      ) +
      trendCard +
      box(
        'between amTools',
        search('名称 / ID / 商品 / 达人') +
          `<small>${campaign ? '活动报表不区分渠道和订单类型' : content ? '仅支持直播和短视频' : '已确认订单按付款或货到付款确认状态统计'} · ${rs.length} 笔归因</small>`,
      ) +
      list(
        [
          labels[dim],
          ...(content
            ? ['浏览 / 点赞 / 评论', '发布达人']
            : campaign
              ? ['参与达人', '售出件数']
              : [sortHead('clicks', '点击'), sortHead('conv', '下单转化率')]),
          sortHead('orders', '订单'),
          sortHead('g', '成交'),
          sortHead('fee', '佣金'),
          '占比',
          '操作',
        ],
        reportRows.map(([k, r], j) => [
          esc(k),
          ...(content
            ? [[sum(r, 'clicks') * 8, sum(r, 'units') * 12, r.length * 3].join(' / '), r[0].partner]
            : campaign
              ? [new Set(r.map((x) => x.partner)).size, sum(r, 'units')]
              : [sum(r, 'clicks'), ratio(r.length, sum(r, 'clicks'))]),
          r.length,
          amount(gross(r)),
          amount(fee(r)),
          ratio(gross(r), total),
          b('drill', '查看转化', j),
        ]),
      )
    )
  }
  let bills = false,
    exportRows = [],
    extra = {},
    chartRows = [],
    chartDays = {},
    ledgerChannel = '',
    billMonth = '',
    timeField = 'date'
  const billKey = (r) => r.bill + ' · ' + r.origin
  const billMon = (r) => (r.bill || '').split('-')[1]?.slice(0, 6).replace(/(\d{4})(\d{2})/, '$1-$2') || ''
  const deducted = (r) => (r.status === '已核销' && r.pay === '已扣款' ? r.fee : 0)
  const totalPaid = (a) => a.reduce((s, r) => s + deducted(r), 0)
  function ledger(rs) {
    const src = i === -1 ? allOrders() : data().orders,
      cross = i === -1
    if (drill) rs = src.filter((r) => drill.ids.includes(r.id))
    if (bills) rs = src.filter((r) => r.status !== '待核销')
    const categoryFilters = ['l1', 'l2', 'l3']
      .map((key, j) => {
        const choices = [
          ...new Set(
            rs
              .filter((r) => (!j || !extra.l1 || extra.l1 === r.l1) && (j < 2 || !extra.l2 || extra.l2 === r.l2))
              .map((r) => r[key])
              .filter(Boolean),
          ),
        ]
        return choices.length
          ? chooser('amExtra_' + key, [['', '一二三'[j] + '级类目'], ...choices.map((x) => [x, x])], extra[key])
          : ''
      })
      .join('')
    const a = (exportRows = rs.filter(
      (r) =>
        Object.entries(extra).every(([k, v]) => !v || r[k] === v) &&
        (!filter || filter === r.status) &&
        match([r.id, r.item, r.partner, r.plan, r.status === '待核销' ? '' : r.bill].join(' ')) &&
        r[timeField] &&
        (!from || r[timeField] >= from) &&
        (!to || r[timeField] <= to) &&
        (!pay || pay === r.pay) &&
        (!origin || origin === r.origin) &&
        (!ledgerChannel || r.channel === ledgerChannel) &&
        (!attrib || r.attrib === attrib) &&
        (!bills || !billMonth || billMon(r) === billMonth),
    ))
    const paid = totalPaid(a),
      effective = a.filter((r) => r.status === '已核销'),
      valid = sum(effective, 'fee'),
      offline = sum(effective.filter((r) => r.pay === '线下结算'), 'fee'),
      onlineDue = valid - paid - offline
    const months = [...new Set(rs.map(billMon))].sort().reverse()
    const h =
      box(
        'between amTools',
        bar(
          segment('ledger', ['转化订单', '核销账单'], +bills) +
            (drill ? b('reset', esc(drill.name) + ' ×') : '') +
            (back ? b('back', '返回来源页') : ''),
        ) + (a.length ? b('export', '导出明细 CSV', '', 'primary') : ''),
      ) +
      box(
        'amBalance card',
        [
          ['预估佣金', fee(a)],
          ['待核销', sum(pending(a), 'fee')],
          ['核销有效', valid],
          ['已扣款', paid],
          [
            '已核销未扣款',
            valid - paid,
            offline || onlineDue
              ? `<small>线下待结算 ${amount(offline)} · 线上待扣款 ${amount(onlineDue)}</small>`
              : '',
          ],
        ]
          .map(([t, v, note]) => `<div><small>${t}</small><strong>${amount(v)}</strong>${note || ''}</div>`)
          .join(''),
      ) +
      bar(
        `<small>${bills ? '全部演示账单' : drill ? '来源明细' : '顶部周期'}</small>` +
          (bills
            ? chooser('amMonth', [['', '全部核销月份'], ...months.map((m) => [m, m])], billMonth)
            : chooser(
                'amTime',
                [
                  ['date', '下单日期'],
                  ['completed', '订单完成日'],
                  ['converted', '转化完成日'],
                  ['charged', '扣款日期'],
                ],
                timeField,
              )) +
          `<input type="date" id="amFrom"  value="${from}" max="${today}"> 至 <input type="date" id="amTo" value="${to}" max="${today}">` +
          chooser(
            'amOrigin',
            [
              ['', '全部来源'],
              ['Seller', '卖家'],
              ['ShopeeManaged', '平台托管'],
            ],
            origin,
          ) +
          chooser(
            'amPay',
            [['', '扣款状态'], ...['已扣款', '待扣款', '线下结算', '未扣款'].map((x) => [x, x])],
            pay,
          ) +
          chooser('amCh', [['', '全部渠道'], ...channels.map((c) => [c, c])], ledgerChannel) +
          chooser(
            'amAttrib',
            [
              ['', '归因类型'],
              ['Direct', '直接订单'],
              ['Indirect', '间接订单（30%）'],
            ],
            attrib,
          ),
      ) +
      (bills
        ? ''
        : bar(
            Object.entries({
              orderState: ['订单状态', '未付款', '处理中', '已完成', '已取消'],
              buyer: ['买家', '新客', '老客'],
              type: ['活动类型', '公开活动', '定向活动'],
              method: ['扣款方式', '订单托管', '卖家钱包', 'AMS 额度', '线下结算'],
            })
              .map(([k, l]) =>
                chooser(
                  'amExtra_' + k,
                  l.map((x, j) => [j ? x : '', x]),
                  extra[k],
                ),
              )
              .join(''),
          )) +
      box(
        'between amTools',
        search('订单 / 达人 / 商品 / 账单', bills ? ['已核销', '已失效'] : ['待核销', '已核销', '已失效']) +
          bar(categoryFilters),
      )
    if (bills) {
      reportRows = groups(a, 'bill').flatMap(([, rr]) => groups(rr, 'origin').map(([, v]) => [billKey(v[0]), v]))
      // 新账单在前；同月按卖家线上 / 平台托管线下排列。
      reportRows.sort(
        (x, y) => y[1][0].date.localeCompare(x[1][0].date) || x[1][0].origin.localeCompare(y[1][0].origin),
      )
      return (
        h +
        list(
          ['账单 / 月份', ...(cross ? ['店铺'] : []), '活动来源', '方式', '订单 / 失效', '有效佣金', '已扣 / 待结算', '操作'],
          reportRows.map(([k, rr], j) => {
            const v = sum(good(rr), 'fee'),
              paid = totalPaid(rr)
            return [
              rr[0].bill + '<small>' + billMon(rr[0]) + '</small>',
              ...(cross ? [esc(rr[0].shop)] : []),
              rr[0].origin,
              rr[0].origin === 'Seller' ? '线上' : '线下',
              rr.length + ' / ' + (rr.length - good(rr).length),
              amount(v),
              amount(paid) + ' / ' + amount(v - paid),
              line(b('statement', '对账', j) + b('drill', '查看订单', j)),
            ]
          }),
        )
      )
    }
    return (
      h +
      list(
        ['订单 / 下单日', ...(cross ? ['店铺'] : []), '商品 / 达人', '成交额', '原始佣金', '核销', '扣款状态', '操作'],
        a.map((r) => [
          r.id + '<small>' + r.date + '</small>',
          ...(cross ? [esc(r.shop)] : []),
          esc(r.item) + '<small>' + r.partner + ' · ' + r.channel + '</small>',
          amount(r.g),
          amount(r.fee) + (r.attrib === 'Indirect' ? '<small>间接 · 直佣 × 30%</small>' : ''),
          status(r.status, r.status !== '已核销'),
          r.pay + '<small>' + r.origin + '</small>',
          b('order', '详情', r.id),
        ]),
      )
    )
  }

  function clear() {
    timeField = 'date'
    extra = {}
    q = filter = rank = kind = cycle = from = to = pay = origin = campaignDate = ''
    attrib = ''
    channel = dim === 4 ? '短视频' : ''
    ledgerChannel = billMonth = ''
    pgStore = {}
    scope = source = 0
    pChannel = pTier = pStatus = ''
    pSort = 'g'
    trend = 0
    trendM = 0
    asortKey = 'g'
    asortDir = true
    chartDays = {}
    back = drill = null
    bills = false
  }
  // —— 跨店视图（全部店铺）：聚合当前范围已授权店铺，写操作点「进入店铺」下钻；AMS Open API 为店铺级授权 ——
  const allOverview = (rs) => overview(rs, { cross: true })
  function allOpen() {
    const choices = ['全部商品', '新增机会', '建议提佣', '建议延长']
    const rows = allD().flatMap(({ s, d }) =>
      products(s.i).map((p) => {
        const r = d.open[p.itemId],
          v = (d.periods || {})[p.itemId] || {},
          st = stats(d.orders.filter((x) => x.plan === '公开活动' && x.item.endsWith(' · ' + p.itemId))),
          flags = [true, !r, !!r && r < rec(p.itemId), !!v.end && v.end <= addD(today, 7)]
        return { s, d, p, r, v, st, flags }
      }),
    )
    const cnt = choices.map((_, j) => rows.filter((x) => !j || x.flags[j]).length)
    const listP = rows.filter(
      (x) =>
        idMatch(x.p.itemId, x.p.name + ' ' + x.s.name + ' ' + x.s.code, 50) &&
        (!filter || filter === (x.r ? '已加入' : '未加入')) &&
        (!scope || x.flags[scope]),
    )
    const st = (x) => x.st
    if (rank)
      listP.sort((a, b) => {
        const sa = st(a),
          sb = st(b)
        if (rank === 'sales') return sb.g - sa.g
        if (rank === 'orders') return sb.orders - sa.orders
        if (rank === 'conv') return sb.conv - sa.conv
        if (!a.r || !b.r) return (a.r ? 0 : 1) - (b.r ? 0 : 1)
        return (rank === 'low' ? 1 : -1) * (a.r - b.r) || sa.g - sb.g
      })
    const pub = stats(orders().filter((r) => r.plan === '公开活动')),
      on = rows.filter((x) => x.r).length,
      addRows = rows.filter((x) => !x.r),
      pg = slicePage(listP, 'open', 'allOpen')
    return (
      statBar([
        ['跨店公开推广覆盖', `${on} / ${rows.length}`, meter(rows.length ? (100 * on) / rows.length : 0) + `${new Set(rows.map((x) => x.s.i)).size} 家店铺在售商品已加入公开推广`],
        ['本期公开成交', amount(pub.g), `${pub.orders} 笔 · 转化 ${ratio(pub.orders, pub.clicks)}`],
        ['公开预估佣金', amount(pub.f), `成交 / 佣金 ${pub.roas ? pub.roas.toFixed(2) + ' 倍' : '—'}`],
        ['待加入商品', addRows.length + ' 件', `分布在 ${new Set(addRows.map((x) => x.s.i)).size} 家店铺 · 进店可批量加入`],
      ]) +
      box(
        'between amTools',
        bar(
          segment(
            'scope',
            choices.map((x, j) => x + ' ' + cnt[j]),
            scope,
          ) +
            chooser(
              'amSort',
              [
                ['', '默认排序'],
                ['sales', '成交从高到低'],
                ['orders', '订单从多到少'],
                ['conv', '转化率从高到低'],
                ['high', '佣金从高到低'],
                ['low', '佣金从低到高'],
              ],
              rank,
            ),
        ) +
          '<small>公开推广的加入 / 调佣 / 移除按店铺生效，点「去加入 / 去调整」进入对应店铺操作</small>',
      ) +
      box('between amTools', search('商品名 / 站点 / 多个 ID 用逗号分隔', ['已加入', '未加入'])) +
      (listP.length
        ? table(
            ['店铺 / 站点', '商品 / 售价', '联盟成交', '预估佣金', '当前 / 建议佣金', '推广周期', '状态', '操作'],
            pg.rows.map((x) => {
              const id = x.p.itemId,
                r = x.r,
                v = x.v
              return [
                `<b>${esc(x.s.name)}</b><small>${x.s.code} · ${esc(x.s.type || '跨境店')}</small>`,
                `<div class="prodCell"><span class="thumb has">${icon('Box', 18)}</span><div><b>${esc(x.p.name)}</b><small>${id} · ${fmtCur(Math.min(...x.p.models.map((m) => m.price)), cur(x.s.i))} 起</small></div></div>`,
                `<b>${amount(x.st.g)}</b><small>${x.st.orders} 笔 · 点击 ${x.st.clicks} · 转化 ${ratio(x.st.orders, x.st.clicks)}</small>`,
                amount(x.st.f) + `<small>${x.st.g ? '佣金率 ' + ratio(x.st.f, x.st.g) : '—'}</small>`,
                `<b>${r ? r + '%' : '—'}</b><small>最低 ${minRate(x.p)}% · 建议 ${suggest(id)}</small>`,
                r ? (v.start || '已生效') + '<small>至 ' + (v.end || '长期') + '</small>' : '—',
                status(!r ? '未加入' : v.start > today ? '未开始' : v.end && v.end < today ? '已结束' : '推广中', !r) + (r ? '<small>' + (v.cid || 'OC-' + id) + '</small>' : ''),
                b('pickShop', r ? '去调整 →' : '去加入 →', x.s.i),
              ]
            }),
          ) + pager(listP.length, 'open', '件商品', 'allOpen')
        : empty('没有符合条件的商品 ' + b('reset', '重置')))
    )
  }
  function allTargeted() {
    const list = allCampaigns(),
      dateOk = (c) => !campaignDate || (c.start <= campaignDate && c.end >= campaignDate),
      rankOf = (c) => ({ 进行中: 0, 未开始: 1 }[phase(c)] ?? 2)
    const cs = list
      .filter(
        ({ c, s }) =>
          (!q ||
            match(c.name + ' ' + c.id + ' ' + s.name) ||
            q.split(/[,，]/).includes(c.id) ||
            Object.keys(c.items).some((id) => match(id + pname(s.i, id)))) &&
          (!filter || phase(c) === filter) &&
          dateOk(c),
      )
      .sort(
        (x, y) =>
          rankOf(x.c) - rankOf(y.c) ||
          (rankOf(x.c) === 1 ? x.c.start.localeCompare(y.c.start) : y.c.start.localeCompare(x.c.start)) ||
          x.s.name.localeCompare(y.s.name),
      )
    const statAll = stats(orders().filter((r) => r.plan !== '公开活动')),
      liveN = list.filter((x) => phase(x.c) === '进行中').length,
      waitN = list.filter((x) => phase(x.c) === '未开始').length,
      doneN = list.length - liveN - waitN
    const pg = slicePage(cs, 'targeted', 'allTargeted')
    const timeline = pg.rows
      .map(({ c, s, d }) => {
        const live = ['进行中', '未开始'].includes(phase(c)),
          span = Math.max(1, daysBetween(c.start, c.end)),
          pct = Math.max(0, Math.min(100, (100 * daysBetween(c.start, today)) / span)),
          leftD = daysBetween(today, c.end),
          rates = Object.values(c.items),
          lo = Math.min(...rates),
          hi = Math.max(...rates),
          rr = d.orders.filter((r) => r.plan.endsWith(' · ' + c.id)),
          rs = stats(rr),
          used = c.budget ? (100 * rs.f) / c.budget : null
        return box(
          'amPlan card',
          box('amDate', '<small>' + c.start.slice(0, 4) + '</small><strong>' + c.start.slice(5).replace('-', '/') + '</strong>' + status(phase(c), !live)) +
            box(
              'amBody',
              box(
                'between',
                `<h3>${esc(c.name)} <small>${c.id} · ${c.managed ? '平台托管' : '卖家创建'}</small></h3>` +
                  b('campaignOrders', '归因成交 ' + amount(rs.g) + ' · ' + rs.orders + ' 笔 →', c.id),
              ) +
                line(`<span class="amShopTag">${s.code} · ${esc(s.name)}</span>`) +
                pair(c.start, c.end === '2999-12-31' ? '长期' : c.end + (phase(c) === '进行中' && leftD >= 0 ? '（剩 ' + leftD + ' 天）' : '')) +
                meter(c.closed ? 0 : pct, c.closed ? '#b9c0cf' : '#148e82') +
                line(
                  `<b>${rates.length} 件商品</b> · ${c.people.length} 位达人　佣金 ${lo === hi ? lo + '%' : lo + '–' + hi + '%'}　预算 ${c.budget ? fmtCur(c.budget, cur(s.i)) : '不限'}${used != null ? '（已用 ' + used.toFixed(1) + '%）' : ''}`,
                ) +
                line(`<small>预估佣金 ${amount(rs.f)} · 成交/佣金 ${rs.roas ? rs.roas.toFixed(2) + ' 倍' : '—'} · 点击 ${rs.clicks} · 转化 ${ratio(rs.orders, rs.clicks)}</small>`) +
                (phase(c) === '终止中'
                  ? line(`<small>已终止 · 尾期计佣至 ${tailEnd(c)}（D+7 00:00 前成交的订单仍计佣金，尾期结束后转「已终止」）</small>`)
                  : '') +
                box(
                  'between',
                  box('amStack', c.people.slice(0, 6).map((id) => avatar(id)).join('')) +
                    line(
                      c.managed
                        ? '<small>平台托管 · 仅列表信息</small>'
                        : b('detail', '详情', c.id) + b('pickShop', '进入店铺管理 →', s.i),
                    ),
                ),
            ),
        )
      })
      .join('')
    return (
      statBar([
        ['活动总数', list.length, `跨 ${new Set(list.map((x) => x.s.i)).size} 家店铺的定向活动`],
        ['进行中', liveN, `占全部 ${ratio(liveN, list.length)}`],
        ['未开始', waitN, '按开始日排期'],
        ['已结束 / 已终止', doneN, '仅可查看'],
        ['近 30 天定向成交', amount(statAll.g), `${statAll.orders} 笔 · 预估佣金 ${amount(statAll.f)}`],
      ]) +
      box('between amTools', `<h3>合作排期 · 跨店 <small>${cs.length} 个活动 · 按状态与开始日排序</small></h3>` + '<small>新建 / 编辑 / 终止按店铺生效，点卡片「进入店铺管理」操作</small>') +
      box(
        'between amTools',
        search('活动、店铺、商品名称或编号', ['进行中', '未开始', '已终止', '已结束', '草稿', '已暂停', '已取消', '终止中']) +
          `<label>查看日期 <input id="amDate" type="date" value="${campaignDate}"></label>`,
      ) +
      (timeline ? timeline + pager(cs.length, 'targeted', '个活动', 'allTargeted') : empty('没有符合条件的活动 ' + b('reset', '重置')))
    )
  }
  function allPartners(rs) {
    const list = allD(),
      labels = ['推荐达人', '平台已管理', '本地收藏'],
      starOf = (id) => list.filter((x) => (x.d.stars || []).includes(id)),
      managedOf = (id) => list.filter((x) => (x.d.managed || []).includes(id)),
      csOf = (id) => list.flatMap((x) => x.d.campaigns.filter((c) => c.people.includes(id)).map((c) => ({ c, s: x.s }))),
      statusOf = (id) => {
        const cs = csOf(id)
        if (cs.some((x) => phase(x.c) === '进行中')) return '合作中'
        if (cs.some((x) => phase(x.c) === '未开始')) return '已邀约'
        return cs.length ? '历史合作' : '未合作'
      }
    const rows = partners.map((pt) => {
      const rr = rs.filter((r) => r.partner === who(pt.id)),
        s = stats(rr)
      return { pt, rr, s, nShops: new Set(rr.filter((r) => r.status !== '已失效').map((r) => r.shop)).size }
    })
    const visible = rows.filter(({ pt }) => {
      const f = starOf(pt.id).length > 0
      if (source === 1 && !managedOf(pt.id).length) return false
      if (source === 2 && !f) return false
      if (filter && filter !== (f ? '已收藏' : '未收藏')) return false
      if (pChannel && pt.channel !== pChannel) return false
      if (pTier && pt.tier !== pTier) return false
      if (pStatus && statusOf(pt.id) !== pStatus) return false
      return q && /^[\d,，\s]+$/.test(q) ? idMatch(pt.id, '', 200) : match(pt.name + ' ' + pt.id + ' ' + pt.cat + ' ' + pt.channel)
    })
    const sorters = {
      g: (x, y) => y.s.g - x.s.g || y.s.orders - x.s.orders,
      orders: (x, y) => y.s.orders - x.s.orders || y.s.g - x.s.g,
      fee: (x, y) => y.s.f - x.s.f,
      conv: (x, y) => y.s.conv - x.s.conv,
      fans: (x, y) => y.pt.fans - x.pt.fans,
      eng: (x, y) => y.pt.eng - x.pt.eng,
    }
    visible.sort(sorters[pSort] || (() => 0))
    const pg = slicePage(visible, 'partners', 'allPartners')
    const active = rows.filter(({ pt }) => statusOf(pt.id) === '合作中').length,
      invited = rows.filter(({ pt }) => statusOf(pt.id) === '已邀约').length,
      brought = new Set(rs.filter((r) => r.status !== '已失效').map(partnerId)).size
    const cards = pg.rows
      .map(({ pt, s, nShops }) => {
        const id = pt.id,
          st = statusOf(id),
          stars = starOf(id),
          managed = managedOf(id)
        return box(
          'card amPartner',
          box(
            'between',
            line(avatar(id) + `<div><h3>${esc(pt.name)}</h3><small>ID ${id} · ${pt.channel} · ${pt.tier}达人</small></div>`) + `<span class="amPill ${pStatusCls(st)}">${st}</span>`,
          ) +
            box('amBio', esc(pt.cat) + (managed.length ? '　· 平台已管理（' + managed.length + ' 家店铺）' : '') + '　· 期望 ' + pt.wish) +
            box(
              'amNumbers',
              `<div><small>粉丝</small><b>${pt.fans} 万</b></div><div><small>平均播放</small><b>${pt.views} 万</b></div><div><small>互动率</small><b>${pt.eng}%</b></div>`,
            ) +
            box(
              'amNumbers amNumbers2',
              `<div><small>跨店成交</small><b>${amount(s.g)}</b></div><div><small>归因订单</small><b>${s.orders}</b></div><div><small>覆盖店铺</small><b>${nShops} 家</b></div>`,
            ) +
            box(
              'between',
              b('profile', '查看档案', id) + line(stars.length ? `<small>已收藏于 ${stars.length > 3 ? stars.length + ' 家店铺' : stars.map((x) => x.s.code).join(' / ')}</small>` : '<small>未收藏 · 进店可收藏与邀约</small>'),
            ),
        )
      })
      .join('')
    return (
      statBar([
        ['达人库', partners.length, '平台推荐 · 跨店共用'],
        ['平台已管理', rows.filter(({ pt }) => managedOf(pt.id).length).length, '任一店铺已管理即计入'],
        ['本地收藏', rows.filter(({ pt }) => starOf(pt.id).length).length, '任一店铺已收藏即计入'],
        ['合作中 / 已邀约', `${active} / ${invited}`, '按跨店定向活动推导'],
        ['本期出单达人', brought, `共 ${rs.length} 笔跨店归因`],
      ]) +
      box(
        'between amTools',
        bar(
          segment('source', labels, source) +
            chooser('amPartnerCh', [['', '全部渠道'], ...channels.map((c) => [c, c])], pChannel) +
            chooser('amTier', [['', '全部分层'], ...['头部', '肩部', '腰部', '成长'].map((x) => [x, x])], pTier) +
            chooser('amPStatus', [['', '全部合作状态'], ...pStatuses.map((x) => [x, x])], pStatus) +
            chooser(
              'amPSort',
              [
                ['g', '按跨店成交'],
                ['orders', '按归因订单'],
                ['conv', '按下单转化率'],
                ['fans', '按粉丝量'],
                ['eng', '按互动率'],
              ],
              pSort,
            ),
        ),
      ) +
      box('between amTools', search('名称 / 达人 ID / 类目', ['已收藏', '未收藏'])) +
      (cards ? box('amPeople', cards) + pager(visible.length, 'partners', '位达人', 'allPartners') : empty('未匹配到达人 ' + b('reset', '重置')))
    )
  }
  function profileAll(id) {
    const pt = pmap[id]
    if (!pt) return notify('未找到该达人')
    const list = allD(),
      all = allOrders(),
      rr = orders().filter((r) => r.partner === who(id)),
      s = stats(rr),
      cs = list.flatMap((x) => x.d.campaigns.filter((c) => c.people.includes(id)).map((c) => ({ c, s: x.s, d: x.d }))),
      st = cs.some((x) => phase(x.c) === '进行中') ? '合作中' : cs.some((x) => phase(x.c) === '未开始') ? '已邀约' : cs.length ? '历史合作' : '未合作',
      stars = list.filter((x) => (x.d.stars || []).includes(id)),
      managedN = list.filter((x) => (x.d.managed || []).includes(id)).length,
      shopsWith = [...new Set(rr.filter((r) => r.status !== '已失效').map((r) => r.shop))]
    const contentRows = groups(rr, 'content')
      .slice(0, 4)
      .map(([k, r]) => [esc(k), r[0].channel, r[0].date, sum(r, 'clicks'), r.length, amount(gross(r))])
    const itemRows = groups(rr, 'item')
      .slice(0, 4)
      .map(([k, r]) => [esc(k), r.length, amount(gross(r)), amount(fee(r))])
    return show(
      '达人档案 · ' + esc(pt.name),
      box(
        'amProfHead',
        avatar(id) +
          `<div><h3>${esc(pt.name)} <small>ID ${id} · 跨店档案（只读）</small></h3><small>${pt.channel} · ${pt.tier}达人 · ${esc(pt.cat)}</small></div>` +
          `<span class="amPill ${pStatusCls(st)}">${st}</span>`,
      ) +
        box(
          'amNumbers',
          `<div><small>粉丝</small><b>${pt.fans} 万</b></div><div><small>近 30 天平均播放</small><b>${pt.views} 万</b></div><div><small>互动率</small><b>${pt.eng}%</b></div><div><small>期望佣金</small><b>${pt.wish}</b></div>`,
        ) +
        metrics(rr) +
        pair('跨店点击（本期）', s.clicks) +
        pair('下单转化率', ratio(s.orders, s.clicks)) +
        pair('客单价', amount(s.aov)) +
        pair('失效订单占比', ratio(s.invalid, s.orders)) +
        pair('覆盖店铺（本期出单）', shopsWith.length + ' 家' + (shopsWith.length ? ' · ' + cardsShops(shopsWith) : '')) +
        pair('历史累计订单（跨店）', all.filter((r) => r.partner === who(id)).length + ' 笔 · ' + amount(gross(all.filter((r) => r.partner === who(id))))) +
        pair('平台关系', managedN ? `平台已管理（${managedN} 家店铺）` : '平台推荐') +
        '<h4>合作活动（跨店）</h4>' +
        (cs.length
          ? table(
              ['活动', '店铺', '状态', '周期', '订单', '成交'],
              cs.map(({ c, s: sh, d }) => {
                const cr = d.orders.filter((r) => r.plan.endsWith(' · ' + c.id))
                return [
                  esc(c.name) + '<small>' + c.id + '</small>',
                  `<span class="amShopTag">${sh.code}</span>${esc(sh.name)}`,
                  status(phase(c), phase(c) !== '进行中'),
                  c.start + ' ~ ' + (c.end === '2999-12-31' ? '长期' : c.end),
                  cr.length,
                  amount(gross(cr)),
                ]
              }),
            )
          : '<small>暂未加入定向活动</small>') +
        '<h4>代表内容（本期 · 跨店）</h4>' +
        (contentRows.length ? table(['内容', '渠道', '最近日期', '点击', '订单', '成交'], contentRows) : '<small>本期暂无内容</small>') +
        '<h4>带货商品（本期 · 跨店）</h4>' +
        (itemRows.length ? table(['商品', '订单', '成交', '预估佣金'], itemRows) : '<small>本期暂无成交</small>') +
        '<h4>收藏与跟进</h4>' +
        `<small>跨店档案只读：收藏（${stars.length ? '已收藏于 ' + (stars.length > 3 ? stars.length + ' 家店铺' : stars.map((x) => esc(x.s.name)).join('、')) : '暂未收藏'}）、合作状态与备注按店铺保存，进入店铺后可编辑并邀约。</small>` +
        box('amShopPick', list.map(({ s: sh }) => b('pickShop', sh.code + ' · ' + sh.name, sh.i)).join('')) +
        bar(b('history', '查看全部转化', id)),
      true,
    )
  }
  function cardsShops(names) {
    return esc(names.slice(0, 3).join('、')) + (names.length > 3 ? ' 等' : '')
  }
  function view() {
    init()
    const shops = scoped()
    if (!shops.length) return empty('当前范围暂无店铺')
    if (i !== -1 && !shops.some((s) => s.i === i)) i = shops.length > 1 ? -1 : shops[0].i
    const t = Math.max(0, tabsA.indexOf(state.tab)),
      key = [i, t, state.days].join('/')
    if (context !== key) {
      clear()
      context = key
    }
    return (
      title(
        '联盟营销',
        day(1 - state.days) + ' – ' + day(0) + ' · ' + (i === -1 ? '跨店 · ' + shops.length + ' 家店铺' : '单店演示') + ' · ' + state.currency + ' · 数据截至 12/16',
        line(
          `<select id="amShop" aria-label="联盟店铺">${opt(
            [['-1', '全部店铺（' + shops.length + ' 家）· 跨店总览'], ...shops.map((s) => [s.i, s.code + ' · ' + s.name])],
            i,
          )}</select>` + b('api', '接口与口径'),
        ),
      ) +
      strip(pageTabs.联盟营销) +
      (i === -1 ? [allOverview, allOpen, allTargeted, allPartners, analysis, ledger][t](orders()) : [overview, openView, targeted, partnersView, analysis, ledger][t](orders()))
    )
  }
  function jump(n, after) {
    state.tab = tabsA[n]
    context = [i, n, state.days].join('/')
    clear()
    after?.()
    render()
  }
  const show = (name, body, wide = false) => modal(name, body, wide, 'amDialog')
  let commit
  function form(name, html, fn, label = '确认保存') {
    commit = fn
    show(
      name,
      '<small>' +
        stores[i].name +
        ' · 本地模拟</small><form id="amForm" novalidate>' +
        html +
        '<p id="amError" role="alert"></p><div class="actions">' +
        b('cancel', '取消', '', '') +
        b('submit', label, '', 'primary') +
        '</div></form>',
      true,
    )
  }
  function done(msg) {
    data().log.unshift(msg)
    save()
    dialog.close()
    render()
    notify(msg)
  }

  function openEdit(a, k, whole = false, retry = null) {
    const d = data(),
      rm = a === 'remove'
    const ids =
      retry ||
      (whole
        ? catalog()
            .filter((p) => (a === 'add' ? !d.open[p.itemId] : d.open[p.itemId]))
            .map((p) => p.itemId)
        : k
          ? [+k]
          : [...document.querySelectorAll('#page [name=item]:checked')].map((e) => +e.value))
    if (!ids.length) return whole ? show('全店操作', empty('当前没有适用商品')) : notify('请先选择商品')
    if (!whole && ids.length > 50) return notify('批量操作每次最多 50 件')
    const ps = ids.map(product)
    if (rm && ids.some((id) => !d.open[id])) return notify('请仅选择已加入的商品')
    if (!whole && !rm && ps.some((p) => p?.status !== '在售')) return notify('请仅选择在售商品')
    const first = ids[0],
      allLive = ids.every((id) => d.open[id] && (!range(id).start || range(id).start <= today))
    // 进行中的商品：已加入且已到开始日、未过结束日（含长期）——官方口径下只能升佣、延期。
    const liveIds = ids.filter((id) => {
      const v = range(id)
      return !!d.open[id] && (!v.start || v.start <= today) && (!v.end || v.end >= today)
    })
    const action = rm ? '移除' : a === 'add' ? '加入' : a === 'update' ? '调整' : '加入 / 调整'
    // 官方单品建议查询每次最多 20 个 ID，独立于写入批量限制。
    const suggestions = new Map()
    for (let j = 0; j < ids.length; j += 20)
      for (const id of ids.slice(j, j + 20)) suggestions.set(id, suggest(id))
    const preview = table(
      ['商品', '提交标识', '当前佣金', '类目最低 / 建议区间'],
      ps.map((p, j) => [
        productName(ids[j]),
        d.open[ids[j]] ? cid(ids[j]) : ids[j],
        d.open[ids[j]] ? d.open[ids[j]] + '%' : '—',
        `${minRate(p)}% · ${suggestions.get(ids[j])}`,
      ]),
    )
    form(
      (whole ? '全店' : '公开推广') + ' · ' + action + ' ' + ids.length + ' 件',
      preview +
        (rm
          ? '<p>确认移除以上商品？移除立即生效，历史归因记录保留；按官方口径，移除后 7 天内该商品成交的订单仍计佣金。</p>'
          : `<div class="formGrid"><label>统一佣金率（%）<input name="rate" value="${d.open[first] || rec(first)}"></label><label>开始日期<input type="date" name="start" ${allLive ? 'disabled' : ''} value="${ids.length === 1 && !allLive ? range(first).start || '' : ''}"></label><label>结束日期<input type="date" name="end" value="${ids.length === 1 ? range(first).end || '' : ''}"></label></div><label>${check('yes', false, 'forever')} 长期有效</label><small>开始日仅影响新增或未开始商品；日期留空保留原设置，新加入默认 10 分钟后开始。${liveIds.length ? '进行中的商品：佣金率只能上调、周期只能延长。' : ''}佣金率不得低于类目最低（手机数码 / 电脑 / 相机 2%，其余 6%，演示口径）；建议区间为模拟值。</small>`),
      (f) => {
        const rate = f.get('rate'),
          start = f.get('start'),
          end = f.get('end'),
          forever = f.has('forever')
        if (!rm && !validRate(rate)) return '佣金率须大于 0 且不超过 100，最多两位小数'
        if (!rm) {
          const low = ids.find((id) => +rate < minRateOf(id))
          if (low) return productName(low) + ' 所属类目最低佣金率为 ' + minRateOf(low) + '%，不能低于该值'
          // 官方 Open Campaign 规则：进行中的商品只可上调佣金率、延长推广周期。
          const down = liveIds.find((id) => +rate < d.open[id])
          if (down) return '进行中商品的佣金率只能上调：' + productName(down) + ' 当前 ' + d.open[down] + '%'
          const short = liveIds.find((id) => {
            const cur = range(id).end
            return cur ? !forever && !!end && end < cur : !forever && !!end
          })
          if (short)
            return (
              '进行中商品的推广周期只能延长：' +
              productName(short) +
              (range(short).end ? '（原结束 ' + range(short).end + '）' : '（原为长期有效，不能改回有到期日）')
            )
        }
        if ((start && start < today) || (end && end < today) || (forever && end))
          return '请检查日期，长期有效时请清空结束日'
        const changes = ids.map((id) => {
          const v = range(id),
            upcoming = !d.open[id] || v.start > today
          return {
            id,
            cid: cid(id),
            before: d.open[id] || 0,
            start: (upcoming && start) || v.start || today,
            end: forever ? '' : end || v.end || '',
            rate: rm ? 0 : +rate,
            had: !!d.open[id],
          }
        })
        if (!rm && changes.some((x) => x.end && x.end < x.start)) return '结束日期不能早于开始日期'
        const task = {
          id: 'AMS-' + (d.jobs.length + 1),
          changes,
          action,
          status: 'Doing',
          fail: [],
          at: Date.now(),
          whole,
        }
        d.jobs.unshift(task)
        if (!whole) finish(task)
        done((whole ? '已提交全店任务 ' : '已处理 ') + task.id + ' · ' + action + ' ' + ids.length + ' 件')
        if (whole) jobs()
      },
      whole ? '提交全店任务' : '确认' + action,
    )
  }
  function finish(task) {
    const d = data()
    if (!task || task.status !== 'Doing') return
    for (const x of task.changes) {
      const p = product(x.id)
      if (
        !p ||
        (x.before != null && x.before !== (d.open[x.id] || 0)) ||
        (x.rate && p.status !== '在售') ||
        x.had !== !!d.open[x.id] ||
        (x.had && cid(x.id) !== x.cid)
      ) {
        task.fail.push(x.id)
        continue
      }
      if (x.rate) {
        d.open[x.id] = x.rate
        d.periods[x.id] = { start: x.start, end: x.end, cid: x.had ? x.cid : 'OC-' + x.id + '-' + task.id }
      } else {
        delete d.open[x.id]
        delete d.periods[x.id]
      }
    }
    task.status = task.fail.length === task.changes.length ? 'Fail' : 'Done'
    task.fail = task.changes
      .filter((x) => task.fail.includes(x.id) || (d.open[x.id] || 0) !== x.rate)
      .map((x) => x.id)
    save()
  }
  function jobs() {
    show(
      '批量任务 · ' + stores[i].name,
      '<p>全店任务完成扫描后，按商品列表回查结果。下架或推广状态变更的商品需重新检查。</p>' +
        (data().jobs.length
          ? table(
              ['任务', '商品数', '进度', '回查结果', '操作'],
              data().jobs.map((t) => [
                t.id + '<small>' + t.action + '</small>',
                t.changes.length,
                t.status === 'Doing' ? '扫描中' : t.status === 'Fail' ? '失败' : '扫描完成',
                t.status === 'Doing' ? '待回查' : t.fail.length ? '差异 ' + t.fail.map((id) => productName(id) + '（' + id + '）').join('、') : '全部一致',
                t.status === 'Doing'
                  ? b('poll', '刷新结果', t.id)
                  : t.fail.length
                    ? b('retry', '重新检查', t.id)
                    : b('receipt', '结果明细', t.id),
              ]),
            )
          : empty('暂无批量任务')),
      true,
    )
  }
  function toOrders(name, rr) {
    const prior = {
      tab: tabsA.indexOf(state.tab),
      q,
      filter,
      dim,
      kind,
      channel,
      cycle,
      bills,
      from,
      to,
      pay,
      origin,
      page: pgOf('').p,
      size: pgOf('').s,
      source,
      campaignDate,
      extra,
      timeField,
    }
    jump(5, () => {
      drill = { name, ids: rr.map((r) => r.id) }
      back = prior
    })
  }

  function edit(c, person, copy = false) {
    const d = data(),
      old = copy ? null : c,
      ps = products(i)
    const stale = old ? Object.keys(old.items).filter((id) => !ps.some((p) => p.itemId === +id)) : []
    // 已开始的定向活动（官方 update_basic_info）不允许改动开始日期，只允许调整名称、预算与结束日期。
    const started = !!old && old.start <= today
    if (!ps.length) return show('暂无在售商品', link('商品管理/在线商品', '查看在线商品'))
    const input = (label, n, v, type = 'text') =>
      `<label>${label}<input type="${type}" name="${n}" value="${esc(v)}"></label>`
    form(
      old ? '编辑定向活动' : '新建定向活动',
      '<div class="formGrid">' +
        input('活动名称', 'name', (c?.name || '') + (copy ? ' · 副本' : '')) +
        (stores[i].code === 'TH'
          ? '<small>泰国站不支持预算</small>'
          : started && !old.budget
            ? '<label>预算<input type="text" name="budget" value="" disabled placeholder="进行中不可新增预算"></label><small>进行中活动只能上调已有预算</small>'
            : input('预算（' + cur(i) + (started ? '，只可上调' : '，留空不限') + '）', 'budget', c?.budget || '')) +
        (started
          ? `<label>开始日期<input type="date" name="start" value="${esc(old.start)}" disabled></label><small>活动已开始：开始日期不可修改；结束日期只可延长、佣金只可上调、达人只可新增</small>`
          : input('开始日期', 'start', old?.start || today, 'date')) +
        input('结束日期' + (started ? '（只可延长）' : ''), 'end', old?.end || '2026-12-31', 'date') +
        '<label>' +
        check('yes', old?.end === '2999-12-31', 'unlimited') +
        ' 长期有效</label>' +
        '</div>' +
        (old
          ? '<p>创建时留言（只读） · ' + esc(old.message) + '</p>'
          : input('给联盟伙伴的留言', 'message', c?.message || '')) +
        (stale.length
          ? '<label>' +
            check('yes', false, 'dropStale') +
            ' 确认移除不可售商品 ' +
            stale.map(productName).join('、') +
            '</label>'
          : '') +
        '<h4>选择商品与佣金率（%）' + (started ? ' <small>进行中：只可上调佣金、新增商品</small>' : '') + '</h4><input id="amFindItem" placeholder="筛选在售商品名称或 ID">' +
        table(
          ['加入', '在售商品', '佣金率'],
          ps.map((p) => {
            const curR = c?.items[p.itemId],
              lockTip = started && curR ? ' · 进行中只可上调（当前 ' + curR + '%）' : ' · 建议 ' + suggest(p.itemId)
            return [
              check(p.itemId, !!curR),
              esc(p.name) + '<small>' + p.itemId + '</small>',
              `<input type="number" step=".01" min="${started && curR ? curR : minRate(p)}" max="100" name="r${p.itemId}" value="${curR || Math.max(minRate(p), rec(p.itemId))}"><small>类目最低 ${minRate(p)}%${lockTip}</small>`,
            ]
          }),
        ) +
        '<h4>选择联盟伙伴与达人筛选' + (started ? ' <small>进行中：只可新增达人，已邀约达人不可移除</small>' : '') + '</h4><input id="amFindPerson" placeholder="按达人名称 / ID / 类目筛选">' +
        '<div class="formGrid amPickPeople">' +
        partners
          .map((pt) => {
            const lock = started && c?.people.includes(pt.id)
            return (
              '<label>' +
              (lock
                ? '<input type="checkbox" checked disabled><input type="hidden" name="person" value="' + pt.id + '">'
                : check(pt.id, person === pt.id || c?.people.includes(pt.id), 'person')) +
              esc(pt.name) +
              ' <small>· ' +
              pt.channel +
              ' / ' +
              pt.tier +
              ' / ' +
              pt.fans +
              ' 万粉</small></label>'
            )
          })
          .join('') +
        '</div>',
      (f) => {
        const val = (n) => String(f.get(n) || '').trim(),
          name = val('name'),
          message = old?.message || val('message'),
          start = started ? old.start : val('start'),
          end = f.has('unlimited') ? '2999-12-31' : val('end'),
          budget = val('budget'),
          people = f.getAll('person').map(Number),
          items = {}
        if (stale.length && !f.has('dropStale')) return '请确认移除不可售商品或先恢复在售状态'
        if (!name || !message) return '请填写活动名称和达人留言'
        if (!start || !end || end <= start || end < today || (!started && start < today))
          return '请检查推广周期：结束日期须晚于开始日期且不早于演示日，开始日期不得早于演示日'
        if (budget && (!Number.isFinite(+budget) || +budget <= 0)) return '预算必须为正数'
        if (!people.length || !f.getAll('item').length) return '请至少选择一件商品和一位达人'
        if (started) {
          // 官方 Target Campaign 规则：进行中只可上调预算、上调佣金、新增达人。
          if (old.budget ? !budget || +budget < old.budget : !!budget)
            return '进行中活动只能上调预算（当前 ' + (old.budget ? fmtCur(old.budget, cur(i)) : '不限') + '，不能取消或调低）'
          if (end < old.end) return '进行中活动结束日期只能延长（当前 ' + (old.end === '2999-12-31' ? '长期有效' : old.end) + '）'
          const removed = old.people.filter((x) => !people.includes(x))
          if (removed.length) return '进行中活动只能新增达人，不能移除已邀约的达人：' + removed.map(who).join('、')
        }
        for (const id of f.getAll('item')) {
          const rv = val('r' + id)
          if (!validRate(rv)) return '请检查所选商品的佣金率（大于 0，最多 100，两位小数）'
          if (+rv < minRateOf(+id)) return productName(id) + ' 所属类目最低佣金率为 ' + minRateOf(+id) + '%，不能低于该值'
          if (started && old && old.items[id] && +rv < old.items[id])
            return '进行中活动的佣金率只能上调：' + productName(id) + ' 当前 ' + old.items[id] + '%'
          items[id] = +rv
        }
        const item = { name, message, start, end, budget: +budget, people, items }
        if (old) {
          const diff = (a, b) => a.filter((x) => !b.includes(x)).length
          const before = Object.keys(old.items),
            after = Object.keys(items)
          d.log.unshift(
            name +
              ' · 商品新增 ' +
              diff(after, before) +
              ' / 移除 ' +
              diff(before, after) +
              ' / 调佣 ' +
              after.filter((x) => old.items[x] && items[x] !== old.items[x]).length +
              ' · 达人新增 ' +
              diff(people, old.people) +
              ' / 移除 ' +
              diff(old.people, people),
          )
        }
        if (old) Object.assign(old, item)
        else d.campaigns.unshift({ ...item, id: 'T' + (i + 1) + '-' + (d.campaigns.length + 1) })
        jump(2)
        done((old ? '已更新' : '已创建') + ' · ' + name)
      },
    )
  }
  function download() {
    const csv = [
      [
        '订单',
        ...(i === -1 ? ['店铺'] : []),
        '日期',
        '归因类型',
        '点击日',
        '商品',
        '达人',
        '活动',
        '币种',
        '成交',
        '原始佣金',
        '核销状态',
        '核销批次',
        '活动来源',
        '扣款状态',
        '已扣金额',
      ],
      ...exportRows.map((r) => [
        r.id,
        ...(i === -1 ? [r.shop] : []),
        r.date,
        r.attrib === 'Indirect' ? '间接（直佣×30%）' : '直接',
        r.click || '',
        r.item,
        r.partner,
        r.plan,
        state.currency,
        ...[r.g, r.fee].map((v) => (v * rates[state.currency][1]).toFixed(2)),
        r.status,
        r.status === '待核销' ? '' : r.bill,
        r.origin,
        r.pay,
        (deducted(r) * rates[state.currency][1]).toFixed(2),
      ]),
    ]
    const a = document.createElement('a')
    a.href = URL.createObjectURL(
      new Blob(
        [
          '\ufeff' +
            csv
              .map((row) =>
                row
                  .map(
                    (v) =>
                      '"' +
                      String(v)
                        .replace(/^[=+@-]/, "'$&")
                        .replaceAll('"', '""') +
                      '"',
                  )
                  .join(','),
              )
              .join('\r\n'),
        ],
        { type: 'text/csv' },
      ),
    )
    a.download = 'AMS-' + (i === -1 ? 'ALL' : stores[i].shopId) + '.csv'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1500)
  }
  function profile(id) {
    if (i === -1) return profileAll(id)
    const d = data(),
      pt = pmap[id]
    if (!pt) return notify('未找到该达人')
    const rr = orders().filter((r) => r.partner === who(id)),
      all = d.orders.filter((r) => r.partner === who(id)),
      s = stats(rr),
      f = d.stars.includes(id),
      st = pStatusOf(d, id),
      cs = d.campaigns.filter((c) => c.people.includes(id))
    const contentRows = groups(rr, 'content')
      .slice(0, 4)
      .map(([k, r]) => [esc(k), r[0].channel, r[0].date, sum(r, 'clicks'), r.length, amount(gross(r))])
    const itemRows = groups(rr, 'item')
      .slice(0, 4)
      .map(([k, r]) => [esc(k), r.length, amount(gross(r)), amount(fee(r))])
    return show(
      '达人档案 · ' + esc(pt.name),
      box(
        'amProfHead',
        avatar(id) +
          `<div><h3>${esc(pt.name)} <small>ID ${id}</small></h3><small>${pt.channel} · ${pt.tier}达人 · ${esc(pt.cat)}</small></div>` +
          `<span class="amPill ${pStatusCls(st)}">${st}</span>`,
      ) +
        box(
          'amNumbers',
          `<div><small>粉丝</small><b>${pt.fans} 万</b></div><div><small>近 30 天平均播放</small><b>${pt.views} 万</b></div><div><small>互动率</small><b>${pt.eng}%</b></div><div><small>期望佣金</small><b>${pt.wish}</b></div>`,
        ) +
        metrics(rr) +
        pair('本店点击（本期）', s.clicks) +
        pair('下单转化率', ratio(s.orders, s.clicks)) +
        pair('客单价', amount(s.aov)) +
        pair('失效订单占比', ratio(s.invalid, s.orders)) +
        pair('历史累计订单', all.length + ' 笔 · ' + amount(gross(all))) +
        pair('平台关系', d.managed.includes(id) ? '平台已管理' : '平台推荐') +
        '<h4>合作活动</h4>' +
        (cs.length
          ? table(
              ['活动', '状态', '周期', '本店订单', '本店成交'],
              cs.map((c) => {
                const cr = all.filter((r) => r.plan.endsWith(' · ' + c.id))
                return [esc(c.name) + '<small>' + c.id + '</small>', status(phase(c), phase(c) !== '进行中'), c.start + ' ~ ' + (c.end === '2999-12-31' ? '长期' : c.end), cr.length, amount(gross(cr))]
              }),
            )
          : '<small>暂未加入定向活动</small>') +
        '<h4>代表内容（本期）</h4>' +
        (contentRows.length
          ? table(['内容', '渠道', '最近日期', '点击', '订单', '成交'], contentRows)
          : '<small>本期暂无本店内容</small>') +
        '<h4>带货商品（本期）</h4>' +
        (itemRows.length ? table(['商品', '订单', '成交', '预估佣金'], itemRows) : '<small>本期暂无本店成交</small>') +
        '<h4>跟进记录（本地演示）</h4>' +
        `<form id="pForm" data-id="${id}"><div class="formGrid"><label>合作状态<select name="pstate">${opt(
          [['', '自动（按活动推导）'], ...pStatuses.map((x) => [x, x])],
          d.pstate?.[id] || '',
        )}</select></label><label>备注<input name="pnote" maxlength="120" value="${esc(d.pnotes?.[id] || '')}" placeholder="例如：报价 12%，下周复投"></label></div><p id="amError" role="alert"></p><div class="actions">${b('psave', '保存跟进', id, 'primary')}</div></form>` +
        bar(
          b('invite', '发起定向合作', id, 'primary') +
            b('star', f ? '★ 已收藏' : '☆ 收藏', id) +
            b('history', '查看全部转化', id),
        ),
      true,
    )
  }
  function act(a, k) {
    const d = db.ams[i] || null,
      hit = d ? (c0 => (c0 ? { c: c0, s: stores[i], d } : null))(d.campaigns.find((x) => x.id === k)) : allCampaigns().find((x) => x.c.id === k),
      c = hit?.c
    if (c?.managed && ['detail', 'edit', 'end', 'copy'].includes(a)) return notify('平台托管活动仅可查看列表信息')
    switch (a) {
      case 'trend':
        trend = +k
        break
      case 'ametric':
        trendM = +k
        break
      case 'asort':
        if (asortKey === k) asortDir = !asortDir
        else {
          asortKey = k
          asortDir = true
        }
        break
      case 'page': {
        const [kk, vv] = splitPg(k)
        pgOf(kk).p = Math.max(1, +vv || 1)
        break
      }
      case 'size': {
        const [kk, vv] = splitPg(k)
        pgOf(kk).s = +vv
        pgOf(kk).p = 1
        break
      }
      case 'scope':
        scope = +k
        pgOf('').p = 1
        filter = ''
        break
      case 'source':
        source = +k
        pgOf('').p = 1
        filter = ''
        break
      case 'campaignOrders': {
        const srcOrders = i === -1 ? allOrders() : d.orders,
          rr = k === '公开活动' ? srcOrders.filter((r) => r.plan === '公开活动') : srcOrders.filter((r) => r.plan.endsWith(' · ' + k))
        return toOrders(k === '公开活动' ? '公开活动' : c?.name || k, rr)
      }
      case 'back': {
        const x = back
        return jump(x.tab, () => {
          ;({
            q,
            filter,
            dim,
            kind,
            channel,
            cycle,
            bills,
            from,
            to,
            pay,
            origin,
            page,
            size,
            source,
            campaignDate,
            extra,
            timeField,
          } = x)
          pgStore[''] = { p: page, s: size || 0 }
        })
      }
      case 'whole': {
        const cs = catalog(),
          addN = cs.filter((p) => !d.open[p.itemId]).length,
          liveN = cs.filter((p) => d.open[p.itemId]).length
        return show(
          '全店操作',
          `<p>范围为当前店铺全部在售商品（${cs.length} 件，其中 ${liveN} 件已在公开推广），不受搜索和分页限制。下一步确认具体清单。</p>` +
            bar(b('all', '加入未推广商品', 'add', 'primary') + b('all', '调整全部推广', 'update', '') + b('all', '移除全部推广', 'remove', '')) +
            `<small>加入 ${addN} 件 · 调整 / 移除 ${liveN} 件。</small>`,
        )
      }
      case 'all':
        return openEdit(k, '', true)
      case 'tasks':
        return jobs()
      case 'poll':
        finish(d.jobs.find((t) => t.id === k))
        render()
        return jobs()
      case 'retry': {
        const task = d.jobs.find((t) => t.id === k)
        if (task.fail.some((id) => !product(id) || (task.action !== '移除' && product(id).status !== '在售')))
          return show(
            '需要先恢复商品',
            '<p>以下商品未在售，请到商品管理检查后重新提交。</p>' + task.fail.map(productName).join('、') + link('商品管理/在线商品', '查看在线商品'),
          )
        return openEdit(task.action === '移除' ? 'remove' : 'rate', '', true, task.fail)
      }
      case 'receipt':
        return show(
          '任务明细 · ' + k,
          table(
            ['商品', '操作标识', '结果'],
            d.jobs.find((t) => t.id === k).changes.map((x) => [productName(x.id), x.had ? x.cid : x.id, x.rate ? x.rate + '%' : '已移除']),
          ),
        )
      case 'statement': {
        const [name, rr] = reportRows[k],
          v = fee(rr),
          paid = totalPaid(rr)
        return show(
          '账单核对 · ' + name,
          pair('下单范围', rr.at(-1).date + ' 至 ' + rr[0].date) +
            pair('核销有效', amount(v)) +
            pair('退款失效', amount(sum(rr, 'fee') - v)) +
            (rr[0].origin === 'Seller' ? pair('已扣款', amount(paid)) + pair('待扣款', amount(v - paid)) : pair('线下待结算', amount(v))) +
            pair('筛选内订单', rr.length) +
            b('drill', '核对订单', k, 'primary'),
        )
      }

      case 'api':
        return show(
          '接口与口径',
          '<p>AMS · 店铺级授权。官方目录 36 项，需核实应用权限及站点资格。所有操作仅更新浏览器本地数据。</p><p>归因成交不等于增量。预估佣金排除失效订单，核销金额不代表已打款。历史样本独立于经营看板，不能相加。</p>' +
            '<p>归因口径：买家点击推广链接后 7 天内下单（last-click）；买家点 A 店链接转买 C 店（间接订单）时按卖家直佣的 30% 计佣；取消 / 退货订单不计佣（已失效）。</p>' +
            '<p>规则口径：进行中的活动只可上调佣金、延长周期、上调预算、新增达人；公开活动移除商品后 7 天内、定向活动终止后 D+7 00:00 前的订单仍计佣。最低佣金率按类目（手机数码 / 电脑 / 相机 2%，其余 6%，演示按新加坡站 2026-08-28 起口径，各站点以当地政策为准）。</p>' +
            '<p>收藏、操作记录、达人档案、备注、CSV 与建议值均为本地演示。点击下列名称查阅官方文档。</p>' +
            amsGroups
              .map(
                ([g, list]) =>
                  `<div class="amApiGroup"><h4>${g} <small>${list.length} 项</small></h4>` +
                  list
                    .map(
                      ([n, dd]) =>
                        `<div class="amApiRow"><a target="_blank" rel="noopener" href="https://open.shopee.cn/documents/v2/v2.ams.${n}?module=127&type=1">${n}</a><small>${dd}</small></div>`,
                    )
                    .join('') +
                  '</div>',
              )
              .join(''),
          true,
        )
      case 'pickShop':
        i = +k
        return render()
      case 'go':
        return jump(+k)
      case 'pending':
        return jump(5, () => (filter = '待核销'))
      case 'reset': {
        const was = bills
        clear()
        bills = was
        break
      }
      case 'search': {
        const value = $('#amQ').value.trim(),
          limit = state.tab === '联盟伙伴' ? 200 : 50
        if (value.split(/[,，]/).length > limit) return notify('单次最多查询 ' + limit + ' 个编号')
        q = value
        pgOf('').p = 1
        break
      }
      case 'prev': {
        const st = pgOf(k || '')
        st.p = Math.max(1, st.p - 1)
        break
      }
      case 'next':
        pgOf(k || '').p++
        break
      case 'dim':
        dim = +k
        pgOf('').p = 1
        q = ''
        channel = dim === 4 ? '短视频' : ''
        kind = ''
        break
      case 'ledger':
        clear()
        bills = !!+k
        break
      case 'chart':
        return toOrders(...chartRows[k])
      case 'day':
        return toOrders(k + ' 明细', chartDays[k] || [])
      case 'drill': {
        const [name, rr] = reportRows[k]
        dialog.close()
        return toOrders(name, rr)
      }
      case 'export':
        return download()
      case 'order': {
        const r = (d ? d.orders : allOrders()).find((r) => r.id === k)
        return show(
          '转化明细 · ' + r.id,
          table(
            ['字段', '订单快照'],
            [
              ['店铺', r.shop],
              ['下单日期', r.date],
              ['归因', (r.attrib === 'Indirect' ? '间接订单（按直佣 30% 计）' : '直接订单') + ' · 点击 ' + (r.click || '—') + ' · 7 天 last-click 窗口'],
              ['订单完成 / 转化完成', (r.completed || '—') + ' / ' + (r.converted || '—')],
              ['扣款日期', r.charged || '—'],
              ['类目', esc([r.l1, r.l2, r.l3].filter(Boolean).join(' / '))],
              ['订单 / 买家', r.orderState + ' · ' + r.buyer],
              ['活动', r.plan],
              ['来源 / 渠道', r.origin + ' · ' + r.channel],
              ['扣款', r.pay + ' · ' + r.method + ' · ' + amount(deducted(r))],
              ['商品', esc(r.item)],
              ['达人', r.partner],
              ['内容', r.content],
              ['原始佣金', amount(r.g) + ' × ' + r.rate + '%' + (r.attrib === 'Indirect' ? ' × 30%（间接）' : '') + ' ≈ ' + amount(r.fee)],
              ['核销', r.status + (r.status === '待核销' ? '' : ' · ' + r.bill)],
              ['核销佣金', r.status === '已核销' ? amount(r.fee) : r.status === '已失效' ? '0 · 退款失效' : '待平台核销'],
            ],
          ),
        )
      }
      case 'log':
        return show(
          '本店操作记录',
          d.log.length ? table(['最近操作优先'], d.log.map((x) => [esc(x)])) : empty('暂无操作'),
        )
      case 'rate':
      case 'remove':
        return openEdit(a, k)
      case 'auto':
        return form(
          '新品自动加入',
          `<label>${check('yes', !!d.auto, 'enabled')} 上架后自动加入公开推广</label><label>新品佣金率（%）<input name="rate" value="${d.auto || 8}"></label><small>仅处理开启后首次识别的在售商品，不追加入存量商品；佣金率不得低于在售商品类目最低（最高 ${Math.max(...catalog().map(minRate), 0)}%，演示口径）。</small>`,
          (f) => {
            if (f.has('enabled') && !validRate(f.get('rate'))) return '请输入有效佣金率'
            const lo = Math.max(...catalog().map(minRate), 0)
            if (f.has('enabled') && +f.get('rate') < lo) return '佣金率不得低于类目最低 ' + lo + '%'
            d.auto = f.has('enabled') ? +f.get('rate') : 0
            done('新品自动加入 · ' + (d.auto ? d.auto + '%' : '已关闭'))
          },
        )
      case 'create':
        return edit()
      case 'invite':
        return edit(null, +k)
      case 'copy':
      case 'edit':
        return edit(c, null, a === 'copy')
      case 'end':
        return form(
          '终止定向活动',
          '<p>确认终止「' + esc(c.name) + '」？终止后不可恢复，可复制为新活动。</p>' +
            '<p>终止立即停止推广；按官方口径，终止后 7 天内（尾期至 ' + addD(today, TAIL_DAYS) + '，D+7 00:00 前）成交的订单仍计佣金，期间活动显示「终止中」。</p>',
          () => {
            c.closed = true
            c.closedAt = today
            done('已终止 · ' + c.name + ' · 尾期计佣至 ' + tailEnd(c))
          },
          '确认终止',
        )
      case 'detail': {
        const sh = hit?.s || stores[i],
          si = sh.i
        return show(
          '活动详情 · ' + esc(c.name),
          `<p>${phase(c)} · ${c.start} 至 ${c.end} · 预算 ${c.budget ? fmtCur(c.budget, cur(si)) : '不限'}</p><p>店铺 · ${esc(sh.code)} · ${esc(sh.name)}</p><p>留言 · ${esc(c.message)}</p><p>达人 · ${c.people.map(who).join('、')}</p>` +
            table(
              ['推广商品', '佣金率'],
              Object.entries(c.items).map(([id, r]) => [pname(si, id), r + '%']),
            ),
        )
      }
      case 'star':
        d.stars = d.stars.includes(+k) ? d.stars.filter((x) => x !== +k) : [...d.stars, +k]
        return done((d.stars.includes(+k) ? '已收藏 ' : '已取消收藏 ') + who(+k))
      case 'profile':
        return profile(+k)
      case 'psave': {
        const f = $('#pForm')
        if (!f) return
        const fd = new FormData(f),
          id = +f.dataset.id,
          note = String(fd.get('pnote') || '').trim(),
          stateV = String(fd.get('pstate') || '')
        if (note.length > 120) return notify('备注最多 120 字')
        d.pstate ??= {}
        d.pnotes ??= {}
        if (stateV) d.pstate[id] = stateV
        else delete d.pstate[id]
        if (note) d.pnotes[id] = note
        else delete d.pnotes[id]
        return done('已保存跟进 · ' + who(id) + ' · ' + pStatusOf(d, id))
      }
      case 'history':
        dialog.close()
        return jump(5, () => (q = who(+k)))
      case 'cancel':
        return dialog.close()
      case 'submit':
        return $('#amForm').requestSubmit()
    }
    render()
  }
  document.addEventListener(
    'click',
    (e) => {
      const el = e.target.closest('[data-ams]')
      if (!el) return
      e.preventDefault()
      e.stopImmediatePropagation()
      act(el.dataset.ams, el.dataset.key)
    },
  )
  document.addEventListener('submit', (e) => {
    if (e.target.id === 'pForm') {
      e.preventDefault()
      return act('psave', e.target.dataset.id)
    }
    if (e.target.id !== 'amForm') return
    e.preventDefault()
    const error = commit(new FormData(e.target))
    if (error) $('#amError').textContent = error
  })
  document.addEventListener('keydown', (e) => {
    if (e.target.matches('circle[data-ams]') && e.key === 'Enter') act('order', e.target.dataset.key)
    if (e.target.id === 'amQ' && e.key === 'Enter') act('search')
    if (e.target.closest('#amForm') && e.key === 'Enter') {
      e.preventDefault()
      $('#amForm').requestSubmit()
    }
  })
  document.addEventListener('change', (e) => {
    const el = e.target
    const controls = {
      amTime: (v) => {
        timeField = v
        from = to = ''
      },
      amSort: (v) => (rank = v),
      amDate: (v) => (campaignDate = v),
      amCycle: (v) => (cycle = v),
      amChannel: (v) => (channel = v),
      amKind: (v) => (kind = v),
      amOrigin: (v) => (origin = v),
      amPay: (v) => (pay = v),
      amCh: (v) => (ledgerChannel = v),
      amAttrib: (v) => (attrib = v),
      amMonth: (v) => (billMonth = v),
      amPartnerCh: (v) => (pChannel = v),
      amTier: (v) => (pTier = v),
      amPStatus: (v) => (pStatus = v),
      amPSort: (v) => (pSort = v),
      amFrom: (v) => (from = v),
      amTo: (v) => (to = v),
    }
    if (el.id.startsWith('amExtra_')) {
      const key = el.id.slice(8)
      extra[key] = el.value
      if (key === 'l1') extra.l2 = ''
      if (key === 'l1' || key === 'l2') extra.l3 = ''
      pgOf('').p = 1
      render()
      return
    }
    if (Object.hasOwn(controls, el.id)) {
      const old = [from, to]
      controls[el.id](el.value)
      if ((from && to && from > to) || to > today || from > today) {
        ;[from, to] = old
        notify('请检查日期范围，不能晚于演示日')
      }
      pgOf('').p = 1
      render()
      return
    }
    if (el.name === 'forever' || el.name === 'unlimited') {
      const end = dialog.querySelector('[name=end]')
      end.disabled = el.checked
      if (el.checked) end.value = ''
    }
    if (el.id === 'amShop') {
      i = +el.value
      render()
    }
    if (el.id === 'amStatus') {
      filter = el.value
      q = $('#amQ').value.trim()
      pgOf('').p = 1
      render()
    }
    if (el.id === 'amAll') document.querySelectorAll('#page [name=item]').forEach((x) => (x.checked = el.checked))
    if (el.name === 'item' && $('#amAll') && !dialog.open)
      $('#amAll').checked = !$('#page [name=item]:not(:checked)')
  })
  document.addEventListener('input', (e) => {
    if (e.target.id === 'amFindItem') {
      dialog
        .querySelectorAll('#amForm tbody tr')
        .forEach((row) => (row.hidden = !row.textContent.toLowerCase().includes(e.target.value.trim().toLowerCase())))
    }
    if (e.target.id === 'amFindPerson') {
      const k = e.target.value.trim().toLowerCase()
      dialog.querySelectorAll('.amPickPeople label').forEach((lab) => (lab.hidden = !lab.textContent.toLowerCase().includes(k)))
    }
  })
  return view
})()
// 36 项 AMS 接口按业务分组，第二列为页面落点或用途。
const amsGroups = [
  [
    '公开活动与佣金',
    [
      ['get_open_campaign_added_product', '已加入公开活动的商品：按名称或最多 50 个 ID 查询，可按佣金排序 → 公开活动列表 / 搜索'],
      ['get_open_campaign_not_added_product', '未加入商品清单，真实资格以平台为准 → 全部商品 / 新增机会'],
      ['batch_add_products_to_open_campaign', '按商品 ID 批量加入并设佣金，每批 ≤50 → 批量加入 / 调佣'],
      ['add_all_products_to_open_campaign', '全店加入，异步任务，结果回查 → 全店操作 · 加入未推广'],
      ['get_auto_add_new_product_toggle_status', '新品自动加入开关与默认佣金回显 → 新品自动加入'],
      ['update_auto_add_new_product_setting', '保存开关与两位小数佣金 → 新品自动加入'],
      ['batch_edit_products_open_campaign_setting', '按活动 ID 批量改佣金 / 周期，每批 ≤50 → 批量加入 / 调佣'],
      ['edit_all_products_open_campaign_setting', '全店调整，留空保留原值，走任务 → 全店操作 · 调整全部'],
      ['batch_remove_products_open_campaign_setting', '按活动 ID 批量移除，历史归因保留 → 批量移除'],
      ['remove_all_products_open_campaign_setting', '全店移除，需确认且独立于当前筛选 → 全店操作 · 移除全部'],
      ['get_open_campaign_batch_task_result', '按 task_id 查询批量任务：Doing / Done / Fail → 批量任务 · 刷新结果'],
      ['get_optimization_suggestion_product', '优化建议：新增机会 / 提佣 / 延长周期 → 建议筛选'],
      ['batch_get_products_suggested_rate', '单品建议佣金区间，每次最多 20 个 ID → 建议区间'],
      ['get_shop_suggested_rate', '店铺建议佣金区间 → 顶部建议佣金率'],
    ],
  ],
  [
    '选品和达人',
    [
      ['get_targeted_campaign_addable_product_list', '定向活动可选商品，失效商品需确认移除 → 新建 / 编辑定向活动'],
      ['get_recommended_affiliate_list', '平台推荐达人，最多 200 位 → 联盟伙伴 · 推荐达人'],
      ['get_managed_affiliate_list', '平台已管理名单，只读且每页 ≤100 → 联盟伙伴 · 平台已管理'],
      ['query_affiliate_list', '按名称模糊查达人 ID，最多 200 个 → 联盟伙伴 · 搜索'],
    ],
  ],
  [
    '定向活动',
    [
      ['create_new_targeted_campaign', '创建定向活动：名称、周期、留言、商品佣金、达人名单 → 新建定向活动'],
      ['get_targeted_campaign_list', '定向活动列表，按状态 / 商品 / 日期查排期 → 合作排期'],
      ['get_targeted_campaign_settings', '查看单个定向活动配置；平台托管不开放 → 详情 / 编辑'],
      ['update_basic_info_of_targeted_campaign', '改名称、周期、预算；留言只读 → 编辑定向活动'],
      ['edit_product_list_of_targeted_campaign', '商品新增 / 移除 / 调佣，需检查失败清单 → 编辑 · 商品'],
      ['edit_affiliate_list_of_targeted_campaign', '达人名单增加 / 移除，需检查失败清单 → 编辑 · 达人'],
      ['terminate_targeted_campaign', '终止活动，不可恢复，可复制重建 → 终止 / 复制'],
    ],
  ],
  [
    '效果分析',
    [
      ['get_performance_data_update_time', '报表最新数据日期 → 更新至 2026-12-16'],
      ['get_shop_performance', '店铺维度：周期、下单 / 确认订单、渠道 → 效果分析 · 店铺'],
      ['get_product_performance', '商品维度：贡献、点击、转化 → 效果分析 · 商品'],
      ['get_affiliate_performance', '达人维度：贡献、点击、佣金 → 效果分析 · 达人'],
      ['get_content_performance', '内容维度：仅短视频和直播 → 效果分析 · 内容'],
      ['get_campaign_key_metrics_performance', '公开 vs 定向关键指标对比 → 联盟概览 · 公开活动 vs 定向活动'],
      ['get_open_campaign_performance', '公开活动按商品归集 → 效果分析 · 活动（公开）'],
      ['get_targeted_campaign_performance', '定向活动按活动归集 → 效果分析 · 活动（定向）'],
    ],
  ],
  [
    '转化与核销',
    [
      ['get_conversion_report', '转化订单明细：商品 / 达人 / 买家 / 状态 / 多时间轴筛选与导出 → 转化订单 + CSV'],
      ['get_validation_list', '核销账单列表：月份、账单 ID、线上 / 线下来源 → 核销账单'],
      ['get_validation_report', '账单下钻：来源、月份、账单 ID、下单区间 → 对账'],
    ],
  ],
]