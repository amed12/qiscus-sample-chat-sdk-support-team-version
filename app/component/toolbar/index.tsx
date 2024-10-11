import React from 'react';
import { View, TouchableWithoutFeedback, StyleSheet, Text, GestureResponderEvent } from 'react-native';

// Define the type for the optional functions passed as props
interface ToolbarProps {
  title: string;
  onPress?: () => void;
  renderLeftButton?: () => JSX.Element;
  renderRightButton?: () => JSX.Element;
  renderMeta?: () => JSX.Element;
}

export default class Toolbar extends React.PureComponent<ToolbarProps> {
  // Function that handles the press event
  _onPress = () => {
    if (this.props.onPress) {
      this.props.onPress();
    }
  };

  render() {
    return (
      <View style={styles.container}>
        {/* Render the left button if the prop is provided */}
        {this.props.renderLeftButton && this.props.renderLeftButton()}

        {/* Title area with onPress functionality */}
        <TouchableWithoutFeedback onPress={this._onPress}>
          <View style={styles.titleContainer}>
            <Text style={styles.title}>{this.props.title}</Text>
            {/* Render meta information if the prop is provided */}
            {this.props.renderMeta && this.props.renderMeta()}
          </View>
        </TouchableWithoutFeedback>

        {/* Render the right button if the prop is provided */}
        {this.props.renderRightButton && this.props.renderRightButton()}
      </View>
    );
  }
}

const styles = StyleSheet.create({
  container: {
    display: 'flex',
    height: 48,
    width: '100%',
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#e8e8e8',
    backgroundColor: 'white',
    flexDirection: 'row',
  },
  titleContainer: {
    display: 'flex',
    flex: 1,
    height: '100%',
    marginLeft: 10,
    justifyContent: 'center',
  },
  title: {
    fontWeight: '600',
    fontSize: 18,
    textAlign: 'left',
    color: '#362c33',
  },
});
