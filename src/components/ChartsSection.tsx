// import type { CSSProperties, ReactNode } from 'react'
// import { BarChart3, MapPin, PieChart as PieChartIcon } from 'lucide-react'
// import {
//   Bar,
//   BarChart,
//   CartesianGrid,
//   Cell,
//   Pie,
//   PieChart,
//   ResponsiveContainer,
//   Tooltip,
//   XAxis,
//   YAxis,
// } from 'recharts'
// import type { JenjangDatum, RingkasanEdm, StatusEdm } from '../types/madrasah'
// import type { RingkasanKelompok } from '../utils/edm'
// import {
//   formatAngka,
//   hitungPersentase,
//   STATUS_CHART_COLORS,
//   STATUS_ORDER,
// } from '../utils/edm'

// interface ChartsSectionProps {
//   ringkasan: RingkasanEdm
//   dataJenjang: JenjangDatum[]
//   dataKelompok: RingkasanKelompok
// }

// const TOOLTIP_CONTENT_STYLE: CSSProperties = {
//   borderRadius: 12,
//   border: '1px solid #e2e8f0',
//   backgroundColor: '#ffffff',
//   boxShadow: '0 16px 36px -16px rgba(15, 23, 42, 0.28)',
//   padding: '10px 12px',
//   fontSize: 12,
//   fontFamily: 'inherit',
//   color: '#0f172a',
// }

// const TOOLTIP_LABEL_STYLE: CSSProperties = {
//   color: '#0f172a',
//   fontWeight: 700,
//   marginBottom: 4,
// }

// const TOOLTIP_ITEM_STYLE: CSSProperties = {
//   padding: '1px 0',
//   fontSize: 12,
// }

// const CARD_KELAS =
//   'flex min-w-0 flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 print:break-inside-avoid'

// const TONE_KELAS = {
//   emerald: 'bg-emerald-50 text-emerald-700',
//   blue: 'bg-blue-50 text-blue-700',
//   violet: 'bg-violet-50 text-violet-700',
// } as const

// function JudulKartu({
//   ikon,
//   judul,
//   subjudul,
//   tone,
// }: {
//   ikon: ReactNode
//   judul: string
//   subjudul: string
//   tone: keyof typeof TONE_KELAS
// }) {
//   return (
//     <div className="flex items-start gap-3">
//       <span
//         className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${TONE_KELAS[tone]}`}
//         aria-hidden="true"
//       >
//         {ikon}
//       </span>
//       <div className="min-w-0">
//         <h3 className="text-[15px] font-bold tracking-tight text-slate-900">{judul}</h3>
//         <p className="mt-0.5 text-xs leading-relaxed text-slate-500 sm:text-[13px]">{subjudul}</p>
//       </div>
//     </div>
//   )
// }

// function LegendaStatus() {
//   return (
//     <div className="flex flex-wrap items-center gap-x-4 gap-y-2 self-start rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-600 shadow-sm sm:self-auto print:hidden">
//       {STATUS_ORDER.map((status) => (
//         <span key={status} className="inline-flex items-center gap-1.5 whitespace-nowrap">
//           <span
//             className="size-2 rounded-full"
//             style={{ backgroundColor: STATUS_CHART_COLORS[status] }}
//             aria-hidden="true"
//           />
//           {status}
//         </span>
//       ))}
//     </div>
//   )
// }

// export function ChartsSection({ ringkasan, dataJenjang, dataKelompok }: ChartsSectionProps) {
//   const total = ringkasan.total

//   const komposisi: Array<{ status: StatusEdm; label: string; value: number; color: string }> = [
//     {
//       status: 'Selesai',
//       label: 'Selesai',
//       value: ringkasan.selesai,
//       color: STATUS_CHART_COLORS.Selesai,
//     },
//     {
//       status: 'Belum selesai',
//       label: 'Belum selesai',
//       value: ringkasan.belumSelesai,
//       color: STATUS_CHART_COLORS['Belum selesai'],
//     },
//     {
//       status: 'Belum mengisi',
//       label: 'Belum mengisi',
//       value: ringkasan.belumMengisi,
//       color: STATUS_CHART_COLORS['Belum mengisi'],
//     },
//   ]

//   const { dimensi, items } = dataKelompok
//   const labelDimensi = dimensi === 'kecamatan' ? 'kecamatan' : 'jenis sekolah'
//   const judulKelompok = dimensi === 'kecamatan' ? 'Progres per kecamatan' : 'Progres Negeri vs Swasta'
//   const subjudulKelompok =
//     dimensi === 'kecamatan'
//       ? 'Capaian selesai tiap kecamatan, diurutkan dari yang terendah'
//       : 'Capaian selesai madrasah negeri dan swasta'

//   const persenKelompok = new Map(items.map((item) => [item.label, item.persentaseSelesai]))
//   const tinggiKelompok = Math.max(210, items.length * 36 + 24)
//   const tickKelompok = (value: unknown): string => {
//     const label = String(value)
//     return `${label} · ${persenKelompok.get(label) ?? 0}%`
//   }

//   const ariaJenjang = dataJenjang
//     .map(
//       (item) =>
//         `${item.jenjang}: ${item.selesai} selesai, ${item.belumSelesai} belum selesai, ${item.belumMengisi} belum mengisi`,
//     )
//     .join('; ')

//   const ariaKelompok = items
//     .map((item) => `${item.label} ${item.persentaseSelesai}% selesai dari ${item.total} madrasah`)
//     .join('; ')

//   const ariaDonut = `Komposisi status EDM dari ${formatAngka(total)} madrasah: ${ringkasan.selesai} selesai, ${ringkasan.belumSelesai} belum selesai, ${ringkasan.belumMengisi} belum mengisi.`

//   return (
//     <section
//       id="visualisasi"
//       aria-labelledby="visualisasi-title"
//       className="scroll-mt-6 print:hidden"
//     >
//       <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
//         <div>
//           <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-emerald-700">
//             Visualisasi data
//           </p>
//           <h2
//             id="visualisasi-title"
//             className="mt-1 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl"
//           >
//             Visualisasi progres EDM
//           </h2>
//           <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-500">
//             Dihitung otomatis dari seluruh data terbaru — komposisi status, sebaran jenjang, dan
//             capaian tiap wilayah.
//           </p>
//         </div>
//         <LegendaStatus />
//       </div>

//       <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-5">
//         {/* Donut komposisi status */}
//         <article className={`${CARD_KELAS} lg:col-span-4`}>
//           <JudulKartu
//             ikon={<PieChartIcon size={17} strokeWidth={2.2} />}
//             judul="Komposisi status EDM"
//             subjudul={`Sebaran ${formatAngka(total)} madrasah`}
//             tone="emerald"
//           />

//           <div className="mt-4 flex flex-1 flex-col justify-center">
//             <div
//               className="relative mx-auto h-[220px] w-full max-w-[240px]"
//               role="img"
//               aria-label={ariaDonut}
//             >
//               <ResponsiveContainer width="100%" height="100%">
//                 <PieChart>
//                   <Pie
//                     data={komposisi}
//                     dataKey="value"
//                     nameKey="label"
//                     cx="50%"
//                     cy="50%"
//                     innerRadius={64}
//                     outerRadius={92}
//                     paddingAngle={3}
//                     cornerRadius={6}
//                     startAngle={90}
//                     endAngle={-270}
//                     stroke="none"
//                     isAnimationActive={false}
//                   >
//                     {komposisi.map((item) => (
//                       <Cell key={item.status} fill={item.color} />
//                     ))}
//                   </Pie>
//                   <Tooltip
//                     contentStyle={TOOLTIP_CONTENT_STYLE}
//                     labelStyle={TOOLTIP_LABEL_STYLE}
//                     itemStyle={TOOLTIP_ITEM_STYLE}
//                     wrapperStyle={{ outline: 'none', zIndex: 20 }}
//                   />
//                 </PieChart>
//               </ResponsiveContainer>

//               <div
//                 className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center"
//                 aria-hidden="true"
//               >
//                 <span className="text-[2rem] font-extrabold leading-none tracking-[-0.03em] text-slate-900 tabular-nums">
//                   {ringkasan.persentaseSelesai}%
//                 </span>
//                 <span className="mt-1 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
//                   selesai
//                 </span>
//               </div>
//             </div>

//             <ul className="mt-4 grid gap-2.5" aria-label="Rincian komposisi status">
//               {komposisi.map((item) => (
//                 <li key={item.status} className="flex items-center justify-between gap-3 text-sm">
//                   <span className="flex items-center gap-2 text-slate-600">
//                     <span
//                       className="size-2.5 shrink-0 rounded-full"
//                       style={{ backgroundColor: item.color }}
//                       aria-hidden="true"
//                     />
//                     {item.label}
//                   </span>
//                   <span className="flex items-center gap-2">
//                     <span className="font-semibold tabular-nums text-slate-800">
//                       {formatAngka(item.value)}
//                     </span>
//                     <span className="w-11 text-right text-xs font-medium tabular-nums text-slate-400">
//                       {hitungPersentase(item.value, total)}%
//                     </span>
//                   </span>
//                 </li>
//               ))}
//             </ul>
//           </div>
//         </article>

//         {/* Stacked bar per jenjang */}
//         <article className={`${CARD_KELAS} lg:col-span-8`}>
//           <JudulKartu
//             ikon={<BarChart3 size={17} strokeWidth={2.2} />}
//             judul="Status per jenjang"
//             subjudul="Jumlah madrasah MI, MTs, dan MA berdasarkan status EDM"
//             tone="blue"
//           />

//           <div
//             className="mt-5 h-[260px] w-full min-w-0"
//             role="img"
//             aria-label={`Grafik batang jumlah madrasah per jenjang berdasarkan status EDM. ${ariaJenjang}.`}
//           >
//             <ResponsiveContainer width="100%" height="100%">
//               <BarChart
//                 data={dataJenjang}
//                 margin={{ top: 8, right: 8, left: -18, bottom: 0 }}
//                 barCategoryGap="30%"
//               >
//                 <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#e2e8f0" />
//                 <XAxis
//                   dataKey="jenjang"
//                   tickLine={false}
//                   axisLine={{ stroke: '#e2e8f0' }}
//                   tick={{ fill: '#475569', fontSize: 12, fontWeight: 600 }}
//                   dy={8}
//                 />
//                 <YAxis
//                   allowDecimals={false}
//                   tickLine={false}
//                   axisLine={false}
//                   tick={{ fill: '#94a3b8', fontSize: 11 }}
//                   width={42}
//                 />
//                 <Tooltip
//                   cursor={{ fill: 'rgba(148, 163, 184, 0.10)' }}
//                   contentStyle={TOOLTIP_CONTENT_STYLE}
//                   labelStyle={TOOLTIP_LABEL_STYLE}
//                   itemStyle={TOOLTIP_ITEM_STYLE}
//                   wrapperStyle={{ outline: 'none', zIndex: 20 }}
//                 />
//                 <Bar
//                   dataKey="selesai"
//                   name="Selesai"
//                   stackId="status"
//                   fill={STATUS_CHART_COLORS.Selesai}
//                   maxBarSize={58}
//                   isAnimationActive={false}
//                 />
//                 <Bar
//                   dataKey="belumSelesai"
//                   name="Belum selesai"
//                   stackId="status"
//                   fill={STATUS_CHART_COLORS['Belum selesai']}
//                   maxBarSize={58}
//                   isAnimationActive={false}
//                 />
//                 <Bar
//                   dataKey="belumMengisi"
//                   name="Belum mengisi"
//                   stackId="status"
//                   fill={STATUS_CHART_COLORS['Belum mengisi']}
//                   radius={[6, 6, 0, 0]}
//                   maxBarSize={58}
//                   isAnimationActive={false}
//                 />
//               </BarChart>
//             </ResponsiveContainer>
//           </div>

//           <div className="mt-4 grid grid-cols-3 gap-2 border-t border-slate-100 pt-4">
//             {dataJenjang.map((item) => (
//               <div key={item.jenjang} className="rounded-xl bg-slate-50 px-3 py-2.5">
//                 <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">
//                   {item.jenjang}
//                 </p>
//                 <p className="mt-1 flex items-baseline gap-1.5">
//                   <span className="text-base font-bold tabular-nums text-slate-800">
//                     {formatAngka(item.total)}
//                   </span>
//                   <span className="text-[11px] font-medium text-slate-500">madrasah</span>
//                   <span className="ml-auto text-[11px] font-semibold tabular-nums text-emerald-700">
//                     {item.persentaseSelesai}%
//                   </span>
//                 </p>
//               </div>
//             ))}
//           </div>
//         </article>

//         {/* Stacked bar per kecamatan / jenis sekolah */}
//         <article className={`${CARD_KELAS} lg:col-span-12`}>
//           <JudulKartu
//             ikon={<MapPin size={17} strokeWidth={2.2} />}
//             judul={judulKelompok}
//             subjudul={subjudulKelompok}
//             tone="violet"
//           />

//           {items.length === 0 ? (
//             <p className="mt-6 rounded-xl border border-dashed border-slate-200 px-4 py-10 text-center text-sm text-slate-500">
//               Belum ada data wilayah untuk ditampilkan.
//             </p>
//           ) : (
//             <div
//               className="mt-5 w-full min-w-0"
//               style={{ height: tinggiKelompok }}
//               role="img"
//               aria-label={`Grafik batang bertumpuk capaian selesai per ${labelDimensi}. ${ariaKelompok}.`}
//             >
//               <ResponsiveContainer width="100%" height="100%">
//                 <BarChart
//                   data={items}
//                   layout="vertical"
//                   margin={{ top: 0, right: 16, left: 4, bottom: 0 }}
//                   barCategoryGap="32%"
//                 >
//                   <CartesianGrid strokeDasharray="4 4" horizontal={false} stroke="#e2e8f0" />
//                   <XAxis
//                     type="number"
//                     allowDecimals={false}
//                     tickLine={false}
//                     axisLine={false}
//                     tick={{ fill: '#94a3b8', fontSize: 11 }}
//                     tickCount={5}
//                   />
//                   <YAxis
//                     type="category"
//                     dataKey="label"
//                     width={150}
//                     interval={0}
//                     tickLine={false}
//                     axisLine={false}
//                     tick={{ fill: '#475569', fontSize: 11, fontWeight: 500 }}
//                     tickFormatter={tickKelompok}
//                   />
//                   <Tooltip
//                     cursor={{ fill: 'rgba(148, 163, 184, 0.08)' }}
//                     contentStyle={TOOLTIP_CONTENT_STYLE}
//                     labelStyle={TOOLTIP_LABEL_STYLE}
//                     itemStyle={TOOLTIP_ITEM_STYLE}
//                     wrapperStyle={{ outline: 'none', zIndex: 20 }}
//                   />
//                   <Bar
//                     dataKey="selesai"
//                     name="Selesai"
//                     stackId="status"
//                     fill={STATUS_CHART_COLORS.Selesai}
//                     barSize={16}
//                     radius={[0, 5, 5, 0]}
//                     isAnimationActive={false}
//                   />
//                   <Bar
//                     dataKey="belumSelesai"
//                     name="Belum selesai"
//                     stackId="status"
//                     fill={STATUS_CHART_COLORS['Belum selesai']}
//                     barSize={16}
//                     radius={[0, 5, 5, 0]}
//                     isAnimationActive={false}
//                   />
//                   <Bar
//                     dataKey="belumMengisi"
//                     name="Belum mengisi"
//                     stackId="status"
//                     fill={STATUS_CHART_COLORS['Belum mengisi']}
//                     barSize={16}
//                     radius={[0, 5, 5, 0]}
//                     isAnimationActive={false}
//                   />
//                 </BarChart>
//               </ResponsiveContainer>
//             </div>
//           )}

//           <p className="mt-3 text-[11px] leading-relaxed text-slate-400">
//             Persentase di samping nama menunjukkan capaian status <strong className="font-semibold text-slate-500">Selesai</strong>.
//             Panjang batang menunjukkan jumlah madrasah pada tiap {labelDimensi}.
//           </p>
//         </article>
//       </div>
//     </section>
//   )
// }
