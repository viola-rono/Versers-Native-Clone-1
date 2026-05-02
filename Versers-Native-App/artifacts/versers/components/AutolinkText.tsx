import React from "react";
import { Linking, Pressable, Text, TextStyle } from "react-native";

const URL_REGEX = /https?:\/\/[^\s<>"{}|\\^`[\]]+/gi;
const EMAIL_REGEX = /[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}/g;
const PHONE_REGEX = /(?<!\d)(\+?1?\s?\(?\d{3}\)?[\s.\-]?\d{3}[\s.\-]?\d{4})(?!\d)/g;

type PartType = "text" | "url" | "email" | "phone";
interface Part { text: string; type: PartType }

function parseText(raw: string): Part[] {
  const parts: Part[] = [];
  const combined = new RegExp(
    `(${URL_REGEX.source})|(${EMAIL_REGEX.source})|(${PHONE_REGEX.source})`,
    "gi"
  );
  let lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = combined.exec(raw)) !== null) {
    if (m.index > lastIndex) {
      parts.push({ text: raw.slice(lastIndex, m.index), type: "text" });
    }
    const matched = m[0];
    const type: PartType = m[1] ? "url" : m[4] ? "email" : "phone";
    parts.push({ text: matched, type });
    lastIndex = m.index + matched.length;
  }
  if (lastIndex < raw.length) {
    parts.push({ text: raw.slice(lastIndex), type: "text" });
  }
  return parts;
}

function openLink(part: Part) {
  if (part.type === "url") {
    Linking.openURL(part.text).catch(() => {});
  } else if (part.type === "email") {
    Linking.openURL(`mailto:${part.text}`).catch(() => {});
  } else if (part.type === "phone") {
    Linking.openURL(`tel:${part.text.replace(/\s/g, "")}`).catch(() => {});
  }
}

interface AutolinkTextProps {
  text: string;
  style?: TextStyle | TextStyle[];
  linkStyle?: TextStyle;
  numberOfLines?: number;
}

export function AutolinkText({ text, style, linkStyle, numberOfLines }: AutolinkTextProps) {
  const parts = parseText(text);

  return (
    <Text style={style} numberOfLines={numberOfLines} selectable={false}>
      {parts.map((part, i) => {
        if (part.type === "text") {
          return (
            <Text key={i} selectable={false}>
              {part.text}
            </Text>
          );
        }
        return (
          <Text
            key={i}
            selectable
            style={[{ textDecorationLine: "underline", opacity: 0.9 }, linkStyle]}
            onPress={() => openLink(part)}
          >
            {part.text}
          </Text>
        );
      })}
    </Text>
  );
}
