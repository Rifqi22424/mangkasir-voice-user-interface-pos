import * as React from "react"
import Svg, { Mask, Path, G } from "react-native-svg"

const ScanButton = (props: any) =>  (
    <Svg
      width={24}
      height={24}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      {...props}
    >
      <Mask
        id="a"
        style={{
          maskType: "luminance"
        }}
        maskUnits="userSpaceOnUse"
        x={5}
        y={5}
        width={14}
        height={14}
      >
        <Path d="M19 5H5v14h14V5z" fill="#fff" />
      </Mask>
      <G
        mask="url(#a)"
        stroke="#0F69F0"
        strokeWidth={1.5}
        strokeMiterlimit={10}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <Path d="M8.5 7.335a5.836 5.836 0 019.333 4.667A5.835 5.835 0 0112 17.834a5.835 5.835 0 01-5.057-8.739L12 12.001" />
        <Path d="M8.984 10.227A3.453 3.453 0 008.5 12c0 1.93 1.57 3.5 3.5 3.5s3.5-1.57 3.5-3.5a3.503 3.503 0 00-4.988-3.167" />
      </G>
    </Svg>
  )

export default ScanButton
