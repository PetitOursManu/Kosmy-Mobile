import { Image } from "expo-image";
import { View, type ViewStyle } from "react-native";

import { useT } from "../i18n";

const TILE = require("../../assets/brand/kosmy-board-tile.png");

/** Logo de Kosmy Board, en tuile comme les logos d'applis : coins à 27 %, fine bordure claire. */
export function BoardLogo({ size = 48, style }: { size?: number; style?: ViewStyle }) {
  const t = useT();
  return (
    <View
      style={[
        {
          width: size,
          height: size,
          borderRadius: size * 0.27,
          overflow: "hidden",
          backgroundColor: "#050505",
          borderWidth: 1,
          borderColor: "rgba(241,237,228,0.14)",
        },
        style,
      ]}
    >
      <Image source={TILE} contentFit="cover" transition={0} style={{ width: "100%", height: "100%" }} accessibilityLabel={t.common.logo("Kosmy Board")} />
    </View>
  );
}
