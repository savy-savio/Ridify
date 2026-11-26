import { Stack } from "expo-router";

const _layout = () => {
  return (
    <>
      {/* <StatusBar style="dark" /> */}

      <Stack
        screenOptions={{
          headerShown: false,
          gestureEnabled: false, // Prevent swiping back
          animation: "fade",
          contentStyle: {
            backgroundColor: "#1C2435",
          },
        }}
      >
        <Stack.Screen name="screen1" />
        <Stack.Screen name="screen2" />
        <Stack.Screen name="screen3" />
      </Stack>
    </>
  );
};

export default _layout;

// const styles = StyleSheet.create({})
