import * as React from "react"
import Svg, { Rect, G, Mask, Path, Defs, ClipPath } from "react-native-svg"

const PrintDevice = (props: any) =>  
(
    <Svg
      width={32}
      height={32}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      {...props}
    >
      <Rect width={32} height={32} rx={16} fill="#0F69F0" />
      <G clipPath="url(#clip0_6564_16926)">
        <Mask
          id="a"
          style={{
            maskType: "luminance"
          }}
          maskUnits="userSpaceOnUse"
          x={4}
          y={4}
          width={24}
          height={24}
        >
          <Path d="M28 4H4v24h24V4z" fill="#fff" />
        </Mask>
        <G mask="url(#a)" fill="#fff">
          <Path d="M20 19v4c0 1.66-1.34 3-3 3h-2c-1.66 0-3-1.34-3-3v-4h8zM11 11V9c0-1.66 1.34-3 3-3h4c1.66 0 3 1.34 3 3v2H11z" />
          <Path
            opacity={0.4}
            d="M22 11H10c-2 0-3 1-3 3v5c0 2 1 3 3 3h2v-3h8v3h2c2 0 3-1 3-3v-5c0-2-1-3-3-3zm-8 4.75h-3c-.41 0-.75-.34-.75-.75s.34-.75.75-.75h3c.41 0 .75.34.75.75s-.34.75-.75.75z"
          />
          <Path d="M14.75 15c0 .41-.34.75-.75.75h-3c-.41 0-.75-.34-.75-.75s.34-.75.75-.75h3c.41 0 .75.34.75.75zM21 19.75H11c-.41 0-.75-.34-.75-.75s.34-.75.75-.75h10c.41 0 .75.34.75.75s-.34.75-.75.75z" />
        </G>
      </G>
      <Defs>
        <ClipPath id="clip0_6564_16926">
          <Path fill="#fff" transform="translate(4 4)" d="M0 0H24V24H0z" />
        </ClipPath>
      </Defs>
    </Svg>
  )


export default PrintDevice 