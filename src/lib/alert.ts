import { Alert as RNAlert, Platform } from "react-native";

type Btn = { text?: string; style?: "default" | "cancel" | "destructive"; onPress?: () => void };

// react-native-web ignores Alert.alert, so on the web version we use the browser dialogs instead.
export const Alert = {
  alert(title: string, message?: string, buttons?: Btn[]) {
    if (Platform.OS !== "web") {
      RNAlert.alert(title, message, buttons as any);
      return;
    }
    const text = message ? `${title}\n\n${message}` : title;
    const action = (buttons ?? []).filter((b) => b.style !== "cancel");
    if ((buttons ?? []).length > 1) {
      if (window.confirm(text)) action[0]?.onPress?.();
    } else {
      window.alert(text);
      buttons?.[0]?.onPress?.();
    }
  },
};
