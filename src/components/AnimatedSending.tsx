import React, {useEffect, useRef} from 'react';
import {Animated, StyleSheet, Image} from 'react-native';

export const AnimatedSending: React.FC = () => {
  const animation = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const startAnimation = () => {
      const timing = Animated.timing(animation, {
        toValue: 1,
        duration: 2000,
        isInteraction: false,
        useNativeDriver: true,
      });
      Animated.loop(timing).start();
    };

    startAnimation();
  }, [animation]);

  const spin = animation.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  return (
    <Animated.Image
      source={require('../../assets/ic_sending.png')}
      style={[
        styles.iconStatus,
        {
          transform: [{rotate: spin}],
        },
      ]}
    />
  );
};

const styles = StyleSheet.create({
  iconStatus: {
    width: 30,
    height: 30,
  },
});

export default AnimatedSending;
