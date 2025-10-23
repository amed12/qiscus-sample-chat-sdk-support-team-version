import React from 'react';
import {
  View,
  TouchableWithoutFeedback,
  StyleSheet,
  Text,
} from 'react-native';

interface ToolbarProps {
  title: string;
  onPress?: () => void;
  renderLeftButton?: () => JSX.Element;
  renderRightButton?: () => JSX.Element;
  renderMeta?: () => JSX.Element;
}

export default class Toolbar extends React.PureComponent<ToolbarProps> {
  _onPress = () => {
    if (this.props.onPress) {
      this.props.onPress();
    }
  };

  render() {
    return (
      <View style={styles.container}>
        {this.props.renderLeftButton && this.props.renderLeftButton()}

        <TouchableWithoutFeedback onPress={this._onPress}>
          <View style={styles.titleContainer}>
            <Text style={styles.title}>{this.props.title}</Text>
            {this.props.renderMeta && this.props.renderMeta()}
          </View>
        </TouchableWithoutFeedback>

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
