// Cross-platform video player. On web (PWA) we use the native <video> tag via dangerouslySetInnerHTML.
// On native, we use expo-video's useVideoPlayer + VideoView.
import { Platform, View, StyleSheet } from "react-native";
import { useVideoPlayer, VideoView } from "expo-video";
import { colors } from "@/src/theme";

type Props = { source: string };

export default function VideoPlayer({ source }: Props) {
  if (Platform.OS === "web") {
    return (
      <View testID="capsule-video" style={styles.web}>
        {/* @ts-ignore -- raw HTML video for the web PWA */}
        <video src={source} controls playsInline style={styles.webVideo as any} />
      </View>
    );
  }
  return <NativeVideo source={source} />;
}

function NativeVideo({ source }: { source: string }) {
  const player = useVideoPlayer(source, (p) => {
    p.loop = false;
  });
  return (
    <VideoView
      testID="capsule-video"
      style={styles.native}
      player={player}
      allowsFullscreen
      contentFit="contain"
      nativeControls
    />
  );
}

const styles = StyleSheet.create({
  web: { width: "100%", aspectRatio: 16 / 9, backgroundColor: "#000" },
  webVideo: { width: "100%", height: "100%", display: "block", backgroundColor: "#000" },
  native: { width: "100%", aspectRatio: 16 / 9, backgroundColor: colors.bg },
});
