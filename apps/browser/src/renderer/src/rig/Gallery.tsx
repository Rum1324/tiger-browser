import type { SpaceHue } from '@tiger/shared'
import { type ReactNode, useState } from 'react'
import {
  AttachCite,
  Avatar,
  Button,
  Byline,
  Check,
  Choice,
  Cite,
  CiteRun,
  Dialog,
  DialogColumns,
  Favicon,
  Icon,
  IconButton,
  Input,
  Keys,
  LinkButton,
  Menu,
  MenuFoot,
  MenuItem,
  MenuRule,
  MenuSection,
  Meter,
  Notice,
  PageEdges,
  Popover,
  PopoverFact,
  PopoverFoot,
  type RingState,
  Seal,
  Sheet,
  SheetFoot,
  SheetMain,
  SheetSide,
  SideSection,
  Tag,
  Voice,
} from '../ui/components'
import { ICON_DATA, type IconName } from '../ui/icons/icon-data'
import './gallery.css'
import { FAVICONS } from '../testing/design-world'

/**
 * The base components in their states, on the Space's frame: the rig's counterpart of the design's
 * component sheet (design/final/shots/components.png). Open with `?screen=ui/components` (and
 * `&theme=dark`). Every element here is the real component the screens use.
 */
const HUES: SpaceHue[] = ['amber', 'coral', 'rose', 'violet', 'indigo', 'sky', 'teal', 'green']

function Section({ title, sub, children }: { title: string; sub: string; children: ReactNode }) {
  return (
    <section className="gal-sec">
      <h2>
        {title}
        <span>{sub}</span>
      </h2>
      <div className="gal-row">{children}</div>
    </section>
  )
}

function Cell({ label, children, frame }: { label: string; children: ReactNode; frame?: boolean }) {
  return (
    <figure className="gal-cell">
      <div className={frame ? 'gal-frame' : 'gal-plain'}>{children}</div>
      <figcaption className="mono">{label}</figcaption>
    </figure>
  )
}

function MiniCard({ ring, frame }: { ring: RingState; frame: boolean }) {
  return (
    <div className="gal-mini">
      <section
        className="card card--page gal-card"
        data-ring={ring ?? ''}
        data-frame={frame ? 'on' : ''}
      >
        <div className="gal-lines">
          <i />
          <i />
          <i />
        </div>
        <PageEdges ring={ring} frame={frame} />
      </section>
    </div>
  )
}

export function Gallery() {
  const [choice, setChoice] = useState<'system' | 'light' | 'dark'>('system')
  const [decision, setDecision] = useState<'in' | 'out' | null>(null)
  const [check, setCheck] = useState(true)
  return (
    <div className="gallery" data-space="amber" data-window="normal">
      <header className="gal-head">
        <h1>Tiger コンポーネント</h1>
        <p>
          画面と同じ部品を、そのまま並べています。寸法と色の役割はDESIGN.md、値はtokens.cssにあります。
        </p>
      </header>

      <Section title="ページのふち" sub="The edge of a page">
        <Cell label="local · blocked · private">
          <MiniCard ring={null} frame={false} />
        </Cell>
        <Cell label="fresh">
          <MiniCard ring="closed" frame={false} />
        </Cell>
        <Cell label="stale">
          <MiniCard ring="open" frame={false} />
        </Cell>
        <Cell label="local + attached">
          <MiniCard ring={null} frame />
        </Cell>
        <Cell label="fresh + attached">
          <MiniCard ring="closed" frame />
        </Cell>
        <Cell label="stale + attached">
          <MiniCard ring="open" frame />
        </Cell>
      </Section>

      <Section title="印と人" sub="Seals and avatars">
        <Cell label="seal 16 / 20 / 24 / 28 / 40">
          {([16, 20, 24, 28, 40] as const).map((s) => (
            <Seal key={s} size={s} hue="amber" char="資" />
          ))}
        </Cell>
        <Cell label="seal--hollow 20 / 24">
          <Seal size={20} hue="amber" char="資" hollow />
          <Seal size={24} hue="amber" char="資" hollow />
        </Cell>
        <Cell label="seal--ai 20 / 24">
          <Seal size={20} ai />
          <Seal size={24} ai />
        </Cell>
        <Cell label="seal--plain" frame>
          <Seal size={28} plain={<Icon name="glasses" />} />
          <Seal size={28} plain={<Icon name="person" />} />
        </Cell>
        <Cell label="eight Space hues (墨 is the private window's)">
          {HUES.map((h) => (
            <Seal key={h} size={24} hue={h} char={h.slice(0, 1).toUpperCase()} />
          ))}
        </Cell>
        <Cell label="av: monogram · av--me">
          <Avatar name="柏木 蓮" size={20} />
          <Avatar name="柏木 蓮" size={24} />
          <Avatar name="柏木 蓮" size={28} />
          <Avatar name="佐伯 遥" size={24} me />
          <Avatar name="佐伯 遥" size={28} me />
        </Cell>
      </Section>

      <Section title="ボタン" sub="Buttons">
        <Cell label="btn--space">
          <Button variant="space" icon="cross">
            スペースに共有
          </Button>
          <Button variant="space" icon="cross" keys={['cmd', 'return']}>
            スペースに共有
          </Button>
          <Button variant="space" icon="cross" disabled>
            スペースに共有
          </Button>
        </Cell>
        <Cell label="btn--ink">
          <Button variant="ink" icon="frame">
            この質問に添付
          </Button>
          <Button variant="ink" icon="uncross">
            共有を解除
          </Button>
          <Button variant="ink" size="sm" keys={['return']}>
            Anthropicに送信
          </Button>
        </Cell>
        <Cell label="btn--line · btn--quiet · btn--sm · menu">
          <Button>キャンセル</Button>
          <Button icon="person">招待</Button>
          <Button variant="quiet" size="sm">
            新しい質問
          </Button>
          <Button size="sm" icon="cross">
            スレッドに投稿
          </Button>
          <Button size="sm" icon="exportOut" menu>
            書き出す
          </Button>
        </Cell>
        <Cell label="btn--lg · link">
          <Button variant="ink" size="lg" icon="exportOut">
            Googleでサインイン
          </Button>
          <LinkButton>保護リストを見る</LinkButton>
        </Cell>
        <Cell label="btn--paper (ask) · .is-pressed · ibtn" frame>
          <Button variant="paper" icon="chat" pressed={false}>
            スペースに聞く
          </Button>
          <Button variant="paper" icon="chat" pressed>
            スペースに聞く
          </Button>
          <IconButton icon="back" label="戻る" />
          <IconButton icon="reload" label="再読み込み" />
          <IconButton icon="fwd" label="進む" disabled />
        </Cell>
        <Cell label="key caps">
          <Keys keys={['cmd', 'K']} />
          <Keys keys={['shift', 'cmd', 'S']} />
          <Keys keys={['return']} />
          <Keys keys={['esc']} />
          <Keys keys={['up', 'down']} />
        </Cell>
      </Section>

      <Section title="入力と選択" sub="Fields and choices">
        <Cell label="input: empty · filled · error">
          <div className="gal-col">
            <Input placeholder="スペースの名前" aria-label="名前" />
            <Input defaultValue="資金調達 2027" aria-label="名前" />
            <Input
              size="sm"
              mono
              defaultValue="kaikei cloud"
              aria-label="サイト"
              error="サイトのアドレスではありません。example.comの形で入力してください。"
            />
          </div>
        </Cell>
        <Cell label="check: on · off · disabled">
          <div className="gal-col">
            <Check checked={check} onChange={setCheck}>
              次回からも同じにする
            </Check>
            <Check checked={false} onChange={() => {}}>
              次回からも同じにする
            </Check>
            <Check checked={false} disabled onChange={() => {}}>
              次回からも同じにする
            </Check>
          </div>
        </Cell>
        <Cell label="seg--box: chosen · none yet">
          <div className="gal-col">
            <Choice<'system' | 'light' | 'dark'>
              label="テーマ"
              value={choice}
              onChange={setChoice}
              options={[
                { value: 'system', label: 'システムに合わせる' },
                { value: 'light', label: 'ライト' },
                { value: 'dark', label: 'ダーク' },
              ]}
            />
            <Choice<'in' | 'out'>
              label="この質問"
              value={decision}
              onChange={setDecision}
              undecidedLabel="選んでください"
              options={[
                { value: 'in', label: '共有する' },
                { value: 'out', label: '含めない' },
              ]}
            />
          </div>
        </Cell>
        <Cell label="meter · tag">
          <div className="gal-col" style={{ width: 160 }}>
            <Meter value={0.42} label="42%" />
            <Tag>あなた</Tag>
          </div>
        </Cell>
      </Section>

      <Section title="チップと印" sub="Chips and marks">
        <Cell label="cite · cite--gone · cite--attach">
          <span className="gal-text">
            <CiteRun text="4,800億円">
              <Cite n={1} label="出典1" />
            </CiteRun>
            、
            <CiteRun text="3,150億円">
              <Cite n={2} label="出典2（共有解除済み）" gone />
            </CiteRun>
            、1,150億円
            <AttachCite>添付</AttachCite>
          </span>
        </Cell>
        <Cell label="byline">
          <Byline parts={['Googleドキュメント', '佐伯 遥', '第2版', '今日12:14']} />
        </Cell>
        <Cell label="favicons (page content, on paper only)">
          {(['gdoc', 'gsheet', 'pdf', 'chat', 'notes', 'mail', 'news', 'bank'] as const).map(
            (f) => (
              <Favicon key={f} src={FAVICONS[f]} />
            ),
          )}
          <Favicon glyph="globe" />
          <Favicon glyph="warn" />
        </Cell>
      </Section>

      <Section title="通知" sub="The notice (in the capsule)">
        <Cell label="notice · notice--capsule" frame>
          <div className="capsule gal-capsule">
            <div className="where">
              <span className="url gal-url">
                <span className="url-sub">drive.</span>
                <span className="url-domain">google.com</span>
                <span className="url-path">/file/d/1Qx9KaigoMarket/view</span>
              </span>
            </div>
            <Notice
              className="notice--capsule"
              icon="download"
              title="ダウンロードしました"
              detail="希薄化シミュレーション.xlsx"
              action={{ label: '開く', onAct: () => {} }}
              closeLabel="閉じる"
              onClose={() => {}}
            />
          </div>
        </Cell>
      </Section>

      <Section title="メニューとポップオーバー" sub="Menus and popovers (drawn in the overlay)">
        <Cell label="menu (behind 共有中)">
          <Menu label="共有中" className="gal-menu">
            <MenuItem icon="doc" label="共有した内容を見る" onSelect={() => {}} />
            <MenuItem icon="keep" label="台帳で見る" onSelect={() => {}} />
            <MenuRule />
            <MenuItem icon="uncross" label="共有を解除…" onSelect={() => {}} />
          </Menu>
        </Cell>
        <Cell label="menu--space: two-line items, section, foot">
          <Menu label="スペース" className="menu--space">
            <MenuSection>スペース</MenuSection>
            <MenuItem
              lead={<Seal size={28} hue="amber" char="資" />}
              label="資金調達 2027"
              detail="メンバー4人・共有41件・オーナー"
              checked
              onSelect={() => {}}
            />
            <MenuItem
              lead={<Seal size={28} hue="green" char="採" />}
              label="採用"
              detail="メンバー3人・共有18件・メンバー"
              checked={false}
              onSelect={() => {}}
            />
            <MenuRule />
            <MenuItem icon="plus" label="新しいスペース…" onSelect={() => {}} />
            <MenuItem
              icon="glasses"
              label="新しいプライベートウインドウ"
              keys={['shift', 'cmd', 'N']}
              onSelect={() => {}}
            />
            <MenuFoot>スペースは、プロジェクトごとの共有の場です。</MenuFoot>
          </Menu>
        </Cell>
        <Cell label="pop (blocked reason)">
          <Popover title="金融サービスのページは共有できません。">
            <p>
              このページの内容は、スペースへの共有にも、質問への添付にも使えません。画面の上だけでなく、Tigerの本体で止めています。
            </p>
            <PopoverFact label="一致したルール" value="tsubamebank.co.jp" />
            <PopoverFoot>
              <LinkButton>保護リストを見る</LinkButton>
            </PopoverFoot>
          </Popover>
        </Cell>
      </Section>

      <Section title="ダイアログとシート" sub="Dialogs and sheets">
        <Cell label="dialog (destructive)">
          <Dialog
            title="「タームシート比較メモ」の共有を解除しますか"
            byline={<Byline parts={['佐伯 遥', '第2版', '11/21 15:48']} />}
            footer={
              <>
                <Button>キャンセル</Button>
                <Button variant="ink" icon="uncross">
                  共有を解除
                </Button>
              </>
            }
          >
            <DialogColumns
              columns={[
                { label: '消えるもの', items: ['本文とすべての版', '検索用のデータ'] },
                { label: '残るもの', items: ['台帳の記録', '回答の中の引用番号'] },
              ]}
            />
          </Dialog>
        </Cell>
        <Cell label="sheet (share): main · space side · foot">
          <div className="gal-sheet">
            <Sheet label="スペースに共有" hue="amber">
              <SheetMain
                title="希薄化シミュレーション"
                sub="Markdown 12行・481文字・google-sheets-export@1で取得"
              >
                <div className="md" role="document">
                  {[
                    '| ラウンド | 調達額 | 持分 |',
                    '|---|---|---|',
                    '| シード | 1.5億円 | 15% |',
                  ].map((l, i) => (
                    <div className={i === 2 ? 'md-line md-line--diff' : 'md-line'} key={l}>
                      <span className="md-no">{i + 1}</span>
                      <span className="md-text">{l}</span>
                    </div>
                  ))}
                </div>
              </SheetMain>
              <SheetSide kind="space">
                <SideSection label="読める人と送り先">
                  <ul className="whos">
                    <li className="who">
                      <Avatar name="佐伯 遥" size={20} me decorative />
                      <span className="who-name">佐伯 遥</span>
                      <span className="who-note">あなた</span>
                    </li>
                    <li className="who">
                      <Seal size={20} ai />
                      <span className="who-name">Tigerのサーバー</span>
                      <span className="who-note">保存と検索</span>
                    </li>
                  </ul>
                </SideSection>
                <SheetFoot note="14:36に読み取った内容を、そのまま送ります。">
                  <Button>キャンセル</Button>
                  <Button variant="space" icon="cross">
                    スペースに共有
                  </Button>
                </SheetFoot>
              </SheetSide>
            </Sheet>
          </div>
        </Cell>
      </Section>

      <Section title="声" sub="The Space's voice (Mincho)">
        <Cell label="voice: ragged-right, chips kept with two characters">
          <div style={{ width: 360 }}>
            <Voice>
              <p>
                TAMの差は定義の違いです。ピッチは請求代行（BPO）を
                <CiteRun text="含み" tail="、">
                  <Cite n={1} label="出典1" />
                </CiteRun>
                レポートは含みません
                <Cite n={2} label="出典2" />。
              </p>
            </Voice>
          </div>
        </Cell>
      </Section>

      <Section title="アイコン" sub={`Icons (${Object.keys(ICON_DATA).length})`}>
        <div className="gal-icons">
          {(Object.keys(ICON_DATA) as IconName[]).map((n) => (
            <span key={n} title={n}>
              <Icon name={n} />
            </span>
          ))}
        </div>
      </Section>
    </div>
  )
}
