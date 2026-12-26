import * as WebBrowser from "expo-web-browser";
import { Linking, Platform } from "react-native";

/**
 * Opens a CV, cover letter or any web link on top of the app, in the in-app browser
 * sheet, so the person stays inside Ridify and closes it with the X to come straight back.
 *
 * - PDFs on Android are shown through Google's document viewer, because the Android
 *   browser would otherwise download the file instead of showing it.
 * - Links that are not web pages (mailto:, tel:) are handed to the phone as before.
 */
export const openDocument = async (url: string) => {
  if (!/^https?:\/\//i.test(url)) {
    await Linking.openURL(url);
    return;
  }

  // ask the file server first, so a blocked or missing file gives a real reason
  let type = "";
  let status = 200;
  try {
    const res = await fetch(url, { method: "HEAD" });
    status = res.status;
    type = res.headers.get("content-type") ?? "";
  } catch {
    // the check itself failed: still try to open the link
  }
  if ([401, 403, 404].includes(status)) {
    throw new Error(`The file server refused this file (error ${status}).`);
  }

  // Android downloads documents instead of showing them, so use an online viewer
  const isDocument =
    /\.(pdf|docx?)(\?|#|$)/i.test(url) ||
    /pdf|msword|wordprocessingml/i.test(type);
  const target =
    Platform.OS === "android" && isDocument
      ? `https://docs.google.com/gview?embedded=1&url=${encodeURIComponent(url)}`
      : url;

  await WebBrowser.openBrowserAsync(target, {
    toolbarColor: "#1B2236",
    controlsColor: "#FF8500",
    showTitle: true,
    enableBarCollapsing: true,
    createTask: false, // Android: stay in the Ridify task instead of opening a separate window
  });
};
