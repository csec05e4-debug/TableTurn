import React from "react";

const icons: Record<string, React.ReactNode> = {
  overview: <><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></>,
  company: <><path d="M4 21V5l10-2v18M14 9h6v12M2 21h20M8 8h2M8 12h2M8 16h2M17 12h1M17 16h1"/></>,
  outlet: <><path d="M3 10h18l-2-6H5l-2 6ZM4 11v9h16v-9M9 20v-6h6v6"/><path d="M3 10a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0"/></>,
  base: <><path d="m12 3 9 5-9 5-9-5 9-5ZM3 12l9 5 9-5M3 16l9 5 9-5"/></>,
  users: <><circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2M16 5a3 3 0 0 1 0 6M18 14a5 5 0 0 1 3 5v1"/></>,
  exit: <><path d="M10 4H5v16h5M13 8l4 4-4 4M8 12h9"/></>,
  plus: <path d="M12 5v14M5 12h14"/>,
  arrow: <><path d="M4 12h15M14 7l5 5-5 5"/></>,
  pin: <><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></>,
  check: <path d="m4 12 5 5L20 6"/>,
  shield: <><path d="m12 2 8 4v6c0 5-4 8-8 10-4-2-8-5-8-10V6l8-4Z"/><path d="m8 12 3 3 5-6"/></>,
  mark: <><path d="M5 9c0-4 3-6 7-6s7 2 7 6M3 11h18M5 14c1 4 4 7 7 7s6-3 7-7M9 16h6"/></>,
  orders: <><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/></>,
  pack: <><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z"/><path d="M12 12 20 7.5M12 12v9M12 12 4 7.5"/></>,
  handover: <><path d="M4 17h10l3-4h3v4M2 12h11M7 8l4-4 4 4"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/></>,
};
export function Icon({ name, size = 20 }: { name: string; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{icons[name]}</svg>;
}

export function BrandMark({ name }: { name: string }) {
  return <span className={"brand-mark brand-" + (name === "Bowlful" ? "bowlful" : name === "WrapStreet" ? "wrapstreet" : "desidabba")} aria-hidden="true">
    <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
      {name === "Bowlful" ? <><path d="M8 23h32c-2 10-8 15-16 15S10 33 8 23ZM13 41h22M15 19c-4-4 4-5 1-10M24 18c-4-4 4-6 1-11M33 19c-4-4 4-5 1-10"/></> :
      name === "WrapStreet" ? <><path d="m10 32 18-22 11 9-18 22-11-9Z"/><path d="m10 32 12-4 8 7M28 10c-2 7 2 12 11 9M15 26l10 1M20 20l10 1"/></> :
      <><path d="M9 19h30v7H9zM11 29h26v7H11zM15 39h18M15 15c2-5 5-7 9-7s7 2 9 7M20 8V5h8v3"/></>}
    </svg>
  </span>;
}

// Original editorial illustration for TableTurn. All shapes are locally authored.
export function KitchenArtwork({ compact = false }: { compact?: boolean }) {
  const id = React.useId().replace(/:/g, "");
  const paint = (name: string) => "url(#" + id + name + ")";
  const seeds = Array.from({ length: 54 }, (_, i) => {
    const angle = i * 2.39996;
    const radius = 9 + Math.sqrt(i / 54) * 66;
    return [Math.cos(angle) * radius, Math.sin(angle) * radius];
  });
  return <svg className={"kitchen-art " + (compact ? "compact" : "")} viewBox="0 0 480 340" role="img" aria-label="Original illustration of a colorful kitchen bowl">
    <defs>
      <radialGradient id={id + "plate"} cx=".32" cy=".24" r=".85"><stop stopColor="#f8e6bd"/><stop offset=".65" stopColor="#cfad79"/><stop offset="1" stopColor="#88663c"/></radialGradient>
      <radialGradient id={id + "food"} cx=".35" cy=".25" r=".8"><stop stopColor="#e7bb6c"/><stop offset="1" stopColor="#92602c"/></radialGradient>
      <linearGradient id={id + "leaf"} x2="1" y2="1"><stop stopColor="#b7ce76"/><stop offset="1" stopColor="#4d793d"/></linearGradient>
      <filter id={id + "shadow"} x="-35%" y="-35%" width="170%" height="180%"><feGaussianBlur stdDeviation="10"/></filter>
    </defs>
    <g fill="none" stroke="#d9b47c" opacity=".32">
      <circle cx="267" cy="170" r="151"/><circle cx="267" cy="170" r="162" strokeDasharray="2 6"/>
      <path d="M37 87h50m-25-25v50M412 253h35m-18-17v34"/>
    </g>
    <ellipse cx="268" cy="283" rx="121" ry="30" fill="#101b17" opacity=".5" filter={paint("shadow")}/>
    <g transform="translate(266 161) rotate(-15)">
      <circle r="121" fill="#987346"/>
      <circle cy="-4" r="119" fill={paint("plate")} stroke="#e6c899" strokeWidth="2"/>
      <circle cy="-4" r="105" fill="#ae8956" stroke="#f0d7a6" strokeWidth="2"/>
      <circle cy="-4" r="99" fill={paint("food")}/>
      <g stroke="#8e6d42" opacity=".5">{Array.from({length: 72}, (_, i) => <path key={i} d="M0 -110v4" transform={"rotate(" + i * 5 + " 0 -4)"}/>)}</g>
      <g transform="translate(-28 -31)">
        {seeds.map(([x,y], i) => <ellipse key={i} cx={x*.68} cy={y*.65} rx="5.5" ry="2.2" transform={"rotate(" + (i*37%160) + " " + x*.68 + " " + y*.65 + ")"} fill={["#f3d595","#dba958","#e9c27c","#f7dfaa"][i%4]}/>)}
      </g>
      <g transform="translate(33 -35)">
        {Array.from({length: 14}, (_,i) => { const a=i*2.4, r=Math.sqrt(i/14)*34; const x=Math.cos(a)*r,y=Math.sin(a)*r; return <g key={i} transform={"translate("+x+" "+y+") rotate("+i*29+")"}><path d="m-9-6 15-3 6 12-15 5Z" fill={i%2 ? "#d78b48" : "#eab56a"} stroke="#a96833"/><path d="m-5-3 9-2" stroke="#f4cc89" strokeWidth="2"/></g>; })}
      </g>
      <g transform="translate(27 37)">
        {Array.from({length: 11}, (_,i) => { const a=i*2.4,r=Math.sqrt(i/11)*35; return <g key={i} transform={"translate("+Math.cos(a)*r+" "+Math.sin(a)*r+") rotate("+i*47+")"}><path d="M-11 2Q0-15 12 0 0 11-11 2Z" fill={paint("leaf")} stroke="#456336"/><path d="M-8 2 9 0" stroke="#c5d98c"/></g>; })}
      </g>
      <g transform="translate(-41 32)">
        {Array.from({length: 7}, (_,i) => <g key={i} transform={"translate("+((i%3)*15-12)+" "+(Math.floor(i/3)*15-10)+") rotate("+i*31+")"}><circle r="9" fill="#a6422e" stroke="#743521"/><circle r="6.5" fill="#e77c51"/><path d="m-4 0 8 0M0-4v8" stroke="#f6aa71" strokeWidth="1.5"/></g>)}
      </g>
      <g transform="translate(0 -2)" fill="none" stroke="#c08397" strokeWidth="4">
        <path d="M-22 9q13-20 27-6M-12 18q18-18 31-8M1-12q11-11 22-2"/>
      </g>
    </g>
    <g transform="translate(71 226) rotate(-27)" opacity=".9">
      <path d="M0 0Q-15-34 6-46 24-18 0 0Z" fill={paint("leaf")} stroke="#91a864"/>
      <path d="M0 0 6-39" stroke="#d3d79a"/>
    </g>
    <g fill="#ddb478"><circle cx="105" cy="269" r="3"/><circle cx="116" cy="258" r="2"/><circle cx="93" cy="278" r="2.5"/></g>
  </svg>;
}
