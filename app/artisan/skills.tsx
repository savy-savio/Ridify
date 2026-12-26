// import { Feather } from "@expo/vector-icons";
// import { Image } from "expo-image";
// import * as ImagePicker from "expo-image-picker";
import { Href, router } from "expo-router";
import {
  // Pressable,
  StyleSheet,
  Text,
} from "react-native";
import {
  AVAILABILITY,
  EXPERIENCE,
  // MAX_WORK_PHOTOS,
  OTHER_TRADE,
  TRADES,
  // skillsForTrade,
  useKyc,
} from "../../components/artisan/kyc-context";
import {
  // Chip,
  // FieldLabel,
  KycFooter,
  KycScreen,
  SelectField,
  TextField,
} from "../../components/artisan/kyc-ui";
// import { useAppDialog } from "../../components/ui/app-dialog";
import type { AppTheme } from "@/constants/app-theme";
import {
  // useTheme,
  useThemedStyles,
} from "@/hooks/use-app-theme";

const MAX_ABOUT = 400;

export default function Skills() {
  // const { theme: t } = useTheme()
  const styles = useThemedStyles(makeStyles);
  // const { show: showDialog, dialog } = useAppDialog();
  const {
    trade,
    setTrade,
    customTrade,
    setCustomTrade,
    experience,
    setExperience,
    availability,
    setAvailability,
    about,
    setAbout,
    // skills,
    // toggleSkill,
    // workPhotos,
    // addWorkPhotos,
    // removeWorkPhoto,
  } = useKyc();

  const isOther = trade === OTHER_TRADE;
  // const skillOptions = skillsForTrade(trade);

  const valid =
    !!trade &&
    (!isOther || customTrade.trim().length >= 2) &&
    !!experience &&
    !!availability &&
    about.trim().length >= 10;

  // const pickPhotos = async () => {
  //   const remaining = MAX_WORK_PHOTOS - workPhotos.length;
  //   if (remaining <= 0) return;
  //   try {
  //     const res = await ImagePicker.launchImageLibraryAsync({
  //       mediaTypes: ["images"],
  //       allowsMultipleSelection: true,
  //       selectionLimit: remaining,
  //       quality: 0.8,
  //     });
  //     if (!res.canceled) {
  //       addWorkPhotos(res.assets.map((a) => a.uri).slice(0, remaining));
  //     }
  //   } catch {
  //     showDialog({
  //       variant: "error",
  //       title: "Could not open photos",
  //       message: "Please try again.",
  //       primaryLabel: "OK",
  //     });
  //   }
  // };

  return (
    <KycScreen
      step={2}
      title="Showcase your skills"
      subtitle="Tell employers what you do and the kind of work you are available for."
      footer={
        <KycFooter
          onBack={() => router.back()}
          nextLabel="Save & continue"
          disabled={!valid}
          onNext={() => router.push("/artisan/identity" as Href)}
        />
      }
    >
      <SelectField
        label="Primary trade"
        required
        value={trade}
        placeholder="Select your trade"
        options={TRADES}
        onSelect={setTrade}
      />

      {isOther && (
        <TextField
          label="Specify your trade"
          required
          value={customTrade}
          onChangeText={setCustomTrade}
          placeholder="e.g. Tiler, Bricklayer, Hair stylist"
          autoCapitalize="words"
          maxLength={40}
        />
      )}

      <SelectField
        label="Years of experience"
        required
        value={experience}
        placeholder="Select experience"
        options={EXPERIENCE}
        onSelect={setExperience}
      />

      <SelectField
        label="Availability"
        required
        value={availability}
        placeholder="Select availability"
        options={AVAILABILITY}
        onSelect={setAvailability}
      />

      <TextField
        label="About your work"
        required
        value={about}
        onChangeText={setAbout}
        placeholder="Briefly describe your skills and the work you do best"
        multiline
        maxLength={MAX_ABOUT}
        textAlignVertical="top"
        style={{ minHeight: 96 }}
      />
      <Text style={styles.counter}>
        {about.length}/{MAX_ABOUT}
      </Text>

      {/* <View style={{ marginTop: 6, marginBottom: 22 }}>
        <FieldLabel label="Add your skills" right="Select all that apply" />
        <View style={styles.chips}>
          {skillOptions.map((s) => (
            <Chip
              key={s}
              label={s}
              selected={skills.includes(s)}
              onPress={() => toggleSkill(s)}
            />
          ))}
        </View>
      </View> */}

      {/* <View style={styles.uploadCard}>
        <View style={styles.uploadHead}>
          <View style={{ flex: 1 }}>
            <Text style={styles.uploadTitle}>Upload your work</Text>
            <Text style={styles.uploadSub}>
              Add up to {MAX_WORK_PHOTOS} clear project photos
            </Text>
          </View>
          <View style={styles.countPill}>
            <Text style={styles.countText}>
              {workPhotos.length}/{MAX_WORK_PHOTOS}
            </Text>
          </View>
        </View>

        <View style={styles.photoGrid}>
          {workPhotos.map((uri) => (
            <View key={uri} style={styles.photoTile}>
              <Image source={{ uri }} style={styles.photo} contentFit="cover" />
              <Pressable
                style={styles.removeBtn}
                onPress={() => removeWorkPhoto(uri)}
                hitSlop={8}
              >
                <Feather name="x" size={13} color="#FFFFFF" />
              </Pressable>
            </View>
          ))}
          {workPhotos.length < MAX_WORK_PHOTOS && (
            <Pressable style={styles.addTile} onPress={pickPhotos}>
              <Feather name="camera" size={22} color={t.text} />
              <Text style={styles.addText}>Add photos</Text>
            </Pressable>
          )}
        </View>

        <Text style={styles.hint}>
          Use recent photos that clearly show the quality of your work.
        </Text>
      </View> */}

      {/* {dialog} */}
    </KycScreen>
  );
}

const makeStyles = (t: AppTheme) =>
  StyleSheet.create({
    counter: {
      marginTop: -14,
      marginBottom: 18,
      textAlign: "right",
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 11,
      color: t.w(0.62),
    },
    chips: { flexDirection: "row", flexWrap: "wrap", gap: 10 },

    uploadCard: {
      backgroundColor: t.card,
      borderRadius: 24,
      borderWidth: 1,
      borderColor: t.w(0.12),
      padding: 18,
    },
    uploadHead: { flexDirection: "row", alignItems: "flex-start" },
    uploadTitle: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 15,
      color: t.text,
    },
    uploadSub: {
      marginTop: 4,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 12,
      color: t.w(0.62),
    },
    countPill: {
      backgroundColor: t.w(0.1),
      borderRadius: 14,
      paddingHorizontal: 12,
      paddingVertical: 6,
    },
    countText: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 12,
      color: t.text,
    },
    photoGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 10,
      marginTop: 16,
    },
    photoTile: {
      width: "31%",
      aspectRatio: 1,
      borderRadius: 16,
      overflow: "hidden",
      backgroundColor: t.w(0.1),
    },
    photo: { width: "100%", height: "100%" },
    removeBtn: {
      position: "absolute",
      top: 6,
      right: 6,
      width: 22,
      height: 22,
      borderRadius: 11,
      backgroundColor: "rgba(15,25,45,0.72)",
      alignItems: "center",
      justifyContent: "center",
    },
    addTile: {
      width: "31%",
      aspectRatio: 1,
      borderRadius: 16,
      borderWidth: 1,
      borderStyle: "dashed",
      borderColor: t.w(0.35),
      backgroundColor: t.w(0.03),
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
    },
    addText: {
      fontFamily: "PlusJakartaSans-Bold",
      fontSize: 11,
      color: t.text,
    },
    hint: {
      marginTop: 14,
      fontFamily: "PlusJakartaSans-Regular",
      fontSize: 11,
      color: t.w(0.62),
    },
  });
