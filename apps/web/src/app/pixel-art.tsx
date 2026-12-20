import { useId } from "react";

export function PixelAvatar({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 28" aria-hidden="true" shapeRendering="crispEdges">
      <path fill="#0b1220" d="M7 2h10v2h3v4h2v9h-3v4h-3v4h-4v-4H8v4H4v-6H2V8h2V4h3z" />
      <path fill="#f7ca72" d="M7 3h10v3h3v7H4V7h3z" />
      <path fill="#d88d4d" d="M4 9h16v4H4zM7 5h10v3H7z" />
      <path fill="#fff0b7" d="M8 9h8v7H8z" />
      <path fill="#17233b" d="M9 11h2v2H9zm5 0h2v2h-2z" />
      <path fill="#63d9b0" d="M6 16h12v7H6z" />
      <path fill="#2e8d82" d="M8 17h3v6H8zm5 0h3v6h-3z" />
      <path fill="#ffe3a0" d="M4 19h3v4H4zm13 0h3v4h-3z" />
      <path fill="#17233b" d="M5 23h4v3H5zm10 0h4v3h-4z" />
    </svg>
  );
}

export function PixelLandscape() {
  const id = useId().replace(/:/gu, "");
  return (
    <svg className="pixel-landscape" viewBox="0 0 400 240" role="img" aria-label="像素世界：星空、山丘、河流和一位戴着黄色兜帽的探索者" shapeRendering="crispEdges">
      <defs>
        <pattern id={`${id}-stars`} width="44" height="42" patternUnits="userSpaceOnUse">
          <path fill="#9cb2d2" d="M4 6h2v2H4zm27 20h2v2h-2z" />
          <path fill="#f8d37e" d="M30 5h2v2h-2z" />
        </pattern>
      </defs>
      <path fill="#101b32" d="M0 0h400v240H0z" />
      <path fill={`url(#${id}-stars)`} d="M0 0h400v150H0z" />
      <path fill="#f8d37e" d="M310 24h18v4h6v17h-6v5h-18v-5h-5V28h5z" />
      <path fill="#101b32" d="M322 22h12v5h6v13h-10v-5h-8z" />
      <path fill="#24385b" d="M0 116h20V99h26V77h20V63h17v14h15v23h19v22h25v26H0zM225 132h17v-23h21V86h21V65h18v21h17v21h16v22h25v26H225z" />
      <path fill="#35516d" d="M0 151h21v-15h25v-17h21v17h18v17h25v21H0zm268 1h18v-19h24v-18h18v18h19v20h25v25H268z" />
      <path fill="#1b554f" d="M0 165h400v75H0z" />
      <path fill="#2b7465" d="M0 170h400v21H0zM0 208h400v13H0z" />
      <path fill="#49a797" d="M171 167h49v13h14v14h18v14h28v32H130v-18h30v-13h18v-14h-7z" />
      <path fill="#83d7bc" d="M180 181h20v4h-20zm19 21h29v4h-29zm-35 19h22v4h-22zm62 11h30v4h-30z" />
      <path fill="#142d36" d="M0 227h132v13H0zm276 0h124v13H276z" />
      <path fill="#f8d37e" d="M51 159h10v4h4v11h-4v4H51v-4h-4v-11h4z" />
      <path fill="#d88d4d" d="M52 164h8v9h-8z" />
      <path fill="#76e2b4" d="M339 172h8v4h4v9h-4v4h-8v-4h-4v-9h4z" />
      <path fill="#1b554f" d="M340 178h6v7h-6z" />
      <path fill="#152d38" d="M105 202h7v22h-7zm-10-13h8v15h-8zm14 0h8v15h-8zm-8-12h9v16h-9z" />
      <path fill="#74c99b" d="M99 190h19v13H99zm7-12h6v13h-6z" />
      <path fill="#142d36" d="M289 205h7v22h-7zm-9-13h8v15h-8zm14 0h8v15h-8zm-8-12h8v16h-8z" />
      <path fill="#74c99b" d="M283 192h18v14h-18zm6-12h6v14h-6z" />
      <g transform="translate(134 159) scale(1.6)">
        <path fill="#0b1220" d="M7 2h10v2h3v4h2v9h-3v4h-3v4h-4v-4H8v4H4v-6H2V8h2V4h3z" />
        <path fill="#f7ca72" d="M7 3h10v3h3v7H4V7h3z" />
        <path fill="#d88d4d" d="M4 9h16v4H4zM7 5h10v3H7z" />
        <path fill="#fff0b7" d="M8 9h8v7H8z" />
        <path fill="#17233b" d="M9 11h2v2H9zm5 0h2v2h-2z" />
        <path fill="#63d9b0" d="M6 16h12v7H6z" />
        <path fill="#2e8d82" d="M8 17h3v6H8zm5 0h3v6h-3z" />
        <path fill="#ffe3a0" d="M4 19h3v4H4zm13 0h3v4h-3z" />
        <path fill="#17233b" d="M5 23h4v3H5zm10 0h4v3h-4z" />
      </g>
    </svg>
  );
}
