import React, { useEffect, useRef, useState } from "react";
import { Animated, Image, StyleSheet } from "react-native";
import { Asset } from "expo-asset";

export const AnimatedSending: React.FC = () => {
  const animation = useRef(new Animated.Value(0)).current; // Animation reference
  const [imageUri, setImageUri] = useState<string | null>(null); // Asset loading

  useEffect(() => {
    // Load the sending icon asynchronously
    const loadAsset = async () => {
      const imageAsset = Asset.fromModule(require('../../../assets/ic_sending.png'));
      await imageAsset.downloadAsync();
      setImageUri(imageAsset.localUri); // Set image URI after loading
    };

    // Start the spinning animation
    const startAnimation = () => {
      const timing = Animated.timing(animation, {
        toValue: 1,
        duration: 2000,
        isInteraction: false,
        useNativeDriver: true,
      });
      Animated.loop(timing).start();
    };

    loadAsset(); // Load the image
    startAnimation(); // Start the animation
  }, [animation]);

  const spin = animation.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "360deg"],
  });

  // Render only if the imageUri is loaded
  if (!imageUri) return null;

  return (
    <Animated.Image
      source={{ uri: imageUri }}
      style={[
        styles.iconStatus,
        {
          transform: [{ rotate: spin }],
        },
      ]}
    />
  );
};

// Define your styles
const styles = StyleSheet.create({
  iconStatus: {
    width: 30,
    height: 30,
  },
});

export default AnimatedSending;
