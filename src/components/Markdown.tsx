import React from "react";
import { Text, View } from "react-native";
import { colors } from "@/lib/theme";

// Tiny renderer for the AI answers: "- " bullets, "1. " numbers and **bold**.
function inline(text: string, color: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g).filter(Boolean);
  return parts.map((p, i) =>
    p.startsWith("**") && p.endsWith("**") ? (
      <Text key={i} style={{ fontWeight: "700", color }}>
        {p.slice(2, -2)}
      </Text>
    ) : (
      <Text key={i}>{p}</Text>
    )
  );
}

export default function Markdown({ text, color = colors.text }: { text: string; color?: string }) {
  const lines = text.replace(/\r/g, "").split("\n");
  return (
    <View>
      {lines.map((raw, i) => {
        const line = raw.trimEnd();
        if (!line.trim()) return <View key={i} style={{ height: 6 }} />;
        const bullet = line.match(/^\s*[-*•]\s+(.*)$/);
        const num = line.match(/^\s*(\d+)[.)]\s+(.*)$/);
        if (bullet || num) {
          return (
            <View key={i} style={{ flexDirection: "row", marginBottom: 3, paddingRight: 4 }}>
              <Text style={{ color, width: 18, lineHeight: 21 }}>{bullet ? "•" : `${num![1]}.`}</Text>
              <Text style={{ color, flex: 1, lineHeight: 21 }}>{inline(bullet ? bullet[1] : num![2], color)}</Text>
            </View>
          );
        }
        return (
          <Text key={i} style={{ color, lineHeight: 21, marginBottom: 3 }}>
            {inline(line.replace(/^#+\s*/, ""), color)}
          </Text>
        );
      })}
    </View>
  );
}
