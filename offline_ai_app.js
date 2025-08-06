import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Alert,
  ActivityIndicator,
  SafeAreaView,
} from 'react-native';
import { ExecutorchModule } from 'react-native-executorch';
import RNFS from 'react-native-fs';

const App = () => {
  const [model, setModel] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isModelLoaded, setIsModelLoaded] = useState(false);
  const [inputText, setInputText] = useState('');
  const [generatedText, setGeneratedText] = useState('');
  const [conversationHistory, setConversationHistory] = useState([]);
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [loadingStatus, setLoadingStatus] = useState('');

  // Model URLs - Use direct download URLs from HuggingFace
  const MODEL_URLS = {
    model: 'https://huggingface.co/software-mansion/react-native-executorch-qwen-2.5/resolve/main/qwen-2.5-0.5B/quantized/qwen2_5_0_5b_8da4w.pte',
    config: 'https://huggingface.co/software-mansion/react-native-executorch-qwen-2.5/resolve/main/qwen-2.5-0.5B/quantized/config.json'
  };

  // Local file paths
  const LOCAL_PATHS = {
    model: `${RNFS.DocumentDirectoryPath}/qwen2_5_0_5b_8da4w.pte`,
    config: `${RNFS.DocumentDirectoryPath}/config.json`
  };

  // Load model on app start
  useEffect(() => {
    initializeModel();
  }, []);

  const checkIfModelExists = async () => {
    try {
      const modelExists = await RNFS.exists(LOCAL_PATHS.model);
      const configExists = await RNFS.exists(LOCAL_PATHS.config);
      return modelExists && configExists;
    } catch (error) {
      console.error('Error checking model files:', error);
      return false;
    }
  };

  const downloadModel = async () => {
    try {
      setLoadingStatus('Downloading model files...');
      setDownloadProgress(0);

      // Download model file (this is the large file ~810MB)
      setLoadingStatus('Downloading qwen2_5_0_5b_8da4w.pte...');
      const modelDownload = RNFS.downloadFile({
        fromUrl: MODEL_URLS.model,
        toFile: LOCAL_PATHS.model,
        progress: (res) => {
          const progress = (res.bytesWritten / res.contentLength) * 95; // 95% for model
          setDownloadProgress(progress);
        }
      });

      await modelDownload.promise;

      // Download config file
      setLoadingStatus('Downloading config.json...');
      const configDownload = RNFS.downloadFile({
        fromUrl: MODEL_URLS.config,
        toFile: LOCAL_PATHS.config,
        progress: (res) => {
          const progress = 95 + (res.bytesWritten / res.contentLength) * 5; // 95-100% for config
          setDownloadProgress(progress);
        }
      });

      await configDownload.promise;
      setDownloadProgress(100);
      setLoadingStatus('Download complete!');

      console.log('Model files downloaded successfully!');
    } catch (error) {
      console.error('Error downloading model:', error);
      throw new Error('Failed to download model files');
    }
  };

  const initializeModel = async () => {
    try {
      setIsLoading(true);
      setDownloadProgress(0);

      // Check if model files already exist locally
      const modelExists = await checkIfModelExists();
      
      if (!modelExists) {
        setLoadingStatus('Model not found locally. Starting download...');
        await downloadModel();
      } else {
        setLoadingStatus('Model found locally. Loading...');
      }

      // Load the model
      await loadModel();

    } catch (error) {
      console.error('Error initializing model:', error);
      Alert.alert(
        'Error', 
        'Failed to initialize AI model. Please check your internet connection and try again.',
        [
          { text: 'Retry', onPress: initializeModel },
          { text: 'Cancel', style: 'cancel' }
        ]
      );
    } finally {
      setIsLoading(false);
      setLoadingStatus('');
      setDownloadProgress(0);
    }
  };
    try {
      setIsLoading(true);
      
  const loadModel = async () => {
    try {
      setLoadingStatus('Loading AI model...');
      
      // Initialize ExecutorchModule
      const executorchModel = new ExecutorchModule();
      
      // Load the model file - the tokenizer is embedded in the .pte file
      // For some models, you might need to pass the config file as well
      await executorchModel.loadMethod(LOCAL_PATHS.model);
      
      setModel(executorchModel);
      setIsModelLoaded(true);
      setLoadingStatus('Model ready!');
      console.log('Model loaded successfully!');
    } catch (error) {
      console.error('Error loading model:', error);
      throw new Error('Failed to load AI model');
    }
  };

  const clearModelCache = async () => {
    try {
      Alert.alert(
        'Clear Model Cache',
        'This will delete the downloaded model files and require re-downloading on next use. Continue?',
        [
          {
            text: 'Cancel',
            style: 'cancel'
          },
          {
            text: 'Clear',
            style: 'destructive',
            onPress: async () => {
              setIsModelLoaded(false);
              setModel(null);
              
              // Delete model files
              const modelExists = await RNFS.exists(LOCAL_PATHS.model);
              const configExists = await RNFS.exists(LOCAL_PATHS.config);
              
              if (modelExists) await RNFS.unlink(LOCAL_PATHS.model);
              if (configExists) await RNFS.unlink(LOCAL_PATHS.config);
              
              Alert.alert('Success', 'Model cache cleared successfully!');
            }
          }
        ]
      );
    } catch (error) {
      console.error('Error clearing cache:', error);
      Alert.alert('Error', 'Failed to clear model cache');
    }
  };

  const generateText = async () => {
    if (!model || !inputText.trim()) {
      Alert.alert('Error', 'Please enter some text and ensure model is loaded.');
      return;
    }

    try {
      setIsLoading(true);
      setGeneratedText('');

      // Prepare the prompt (you can customize this format)
      const prompt = `Human: ${inputText.trim()}\nAssistant:`;
      
      // Generate text with the model
      const result = await model.forward(prompt, {
        temperature: 0.7,
        maxTokens: 150,
        topP: 0.9,
      });

      const response = result.text || result;
      setGeneratedText(response);
      
      // Add to conversation history
      const newEntry = {
        id: Date.now(),
        input: inputText.trim(),
        output: response,
        timestamp: new Date().toLocaleTimeString(),
      };
      
      setConversationHistory(prev => [newEntry, ...prev]);
      setInputText('');
      
    } catch (error) {
      console.error('Error generating text:', error);
      Alert.alert('Error', 'Failed to generate text. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const clearHistory = () => {
    setConversationHistory([]);
    setGeneratedText('');
    setInputText('');
  };

  const renderConversationItem = ({ item }) => (
    <View style={styles.conversationItem}>
      <View style={styles.messageContainer}>
        <View style={styles.userMessage}>
          <Text style={styles.messageLabel}>You:</Text>
          <Text style={styles.messageText}>{item.input}</Text>
        </View>
        <View style={styles.aiMessage}>
          <Text style={styles.messageLabel}>AI:</Text>
          <Text style={styles.messageText}>{item.output}</Text>
        </View>
        <Text style={styles.timestamp}>{item.timestamp}</Text>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Offline AI Chat</Text>
        <View style={styles.headerRight}>
          <View style={styles.statusContainer}>
            <View style={[
              styles.statusDot, 
              { backgroundColor: isModelLoaded ? '#4CAF50' : '#FF5722' }
            ]} />
            <Text style={styles.statusText}>
              {isModelLoaded ? 'Model Ready' : 'Loading Model...'}
            </Text>
          </View>
          <TouchableOpacity 
            style={styles.cacheButton} 
            onPress={clearModelCache}
            disabled={isLoading}
          >
            <Text style={styles.cacheButtonText}>Clear Cache</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Loading Progress */}
      {isLoading && (
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>{loadingStatus}</Text>
          {downloadProgress > 0 && (
            <View style={styles.progressContainer}>
              <View style={styles.progressBar}>
                <View style={[styles.progressFill, { width: `${downloadProgress}%` }]} />
              </View>
              <Text style={styles.progressText}>{Math.round(downloadProgress)}%</Text>
            </View>
          )}
          <ActivityIndicator size="large" color="#2196F3" style={{ marginTop: 10 }} />
        </View>
      )}

      <View style={styles.inputContainer}>
        <TextInput
          style={styles.textInput}
          placeholder="Type your message here..."
          placeholderTextColor="#666"
          value={inputText}
          onChangeText={setInputText}
          multiline
          maxLength={500}
        />
        <View style={styles.buttonContainer}>
          <TouchableOpacity
            style={[styles.button, (!isModelLoaded || isLoading) && styles.buttonDisabled]}
            onPress={generateText}
            disabled={!isModelLoaded || isLoading}
          >
            {isLoading ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <Text style={styles.buttonText}>Generate</Text>
            )}
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.button, styles.clearButton]}
            onPress={clearHistory}
          >
            <Text style={styles.buttonText}>Clear</Text>
          </TouchableOpacity>
        </View>
      </View>

      {generatedText ? (
        <View style={styles.outputContainer}>
          <Text style={styles.outputLabel}>Latest Response:</Text>
          <ScrollView style={styles.outputScroll}>
            <Text style={styles.outputText}>{generatedText}</Text>
          </ScrollView>
        </View>
      ) : null}

      <View style={styles.historyContainer}>
        <Text style={styles.historyTitle}>
          Conversation History ({conversationHistory.length})
        </Text>
        <ScrollView style={styles.historyScroll}>
          {conversationHistory.map((item) => (
            <View key={item.id} style={styles.conversationItem}>
              <View style={styles.userMessage}>
                <Text style={styles.messageLabel}>You:</Text>
                <Text style={styles.messageText}>{item.input}</Text>
              </View>
              <View style={styles.aiMessage}>
                <Text style={styles.messageLabel}>AI:</Text>
                <Text style={styles.messageText}>{item.output}</Text>
              </View>
              <Text style={styles.timestamp}>{item.timestamp}</Text>
            </View>
          ))}
          {conversationHistory.length === 0 && (
            <Text style={styles.emptyText}>No conversations yet. Start by typing a message above!</Text>
          )}
        </ScrollView>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    backgroundColor: '#2196F3',
    padding: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
  },
  statusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 6,
  },
  statusText: {
    color: '#fff',
    fontSize: 12,
  },
  cacheButton: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  cacheButtonText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '500',
  },
  loadingContainer: {
    backgroundColor: '#fff',
    margin: 16,
    padding: 20,
    borderRadius: 8,
    alignItems: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  loadingText: {
    fontSize: 16,
    fontWeight: '500',
    color: '#333',
    marginBottom: 10,
    textAlign: 'center',
  },
  progressContainer: {
    width: '100%',
    alignItems: 'center',
    marginVertical: 10,
  },
  progressBar: {
    width: '100%',
    height: 8,
    backgroundColor: '#e0e0e0',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#2196F3',
    borderRadius: 4,
  },
  progressText: {
    marginTop: 5,
    fontSize: 12,
    color: '#666',
    fontWeight: '500',
  },
  inputContainer: {
    backgroundColor: '#fff',
    margin: 16,
    borderRadius: 8,
    padding: 16,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  textInput: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 6,
    padding: 12,
    fontSize: 16,
    minHeight: 80,
    maxHeight: 120,
    textAlignVertical: 'top',
  },
  buttonContainer: {
    flexDirection: 'row',
    marginTop: 12,
    gap: 12,
  },
  button: {
    backgroundColor: '#2196F3',
    padding: 12,
    borderRadius: 6,
    flex: 1,
    alignItems: 'center',
  },
  buttonDisabled: {
    backgroundColor: '#ccc',
  },
  clearButton: {
    backgroundColor: '#FF5722',
  },
  buttonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
  },
  outputContainer: {
    backgroundColor: '#fff',
    marginHorizontal: 16,
    marginBottom: 16,
    borderRadius: 8,
    padding: 16,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  outputLabel: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 8,
    color: '#333',
  },
  outputScroll: {
    maxHeight: 150,
  },
  outputText: {
    fontSize: 15,
    lineHeight: 22,
    color: '#333',
  },
  historyContainer: {
    flex: 1,
    backgroundColor: '#fff',
    marginHorizontal: 16,
    marginBottom: 16,
    borderRadius: 8,
    padding: 16,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  historyTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 12,
    color: '#333',
  },
  historyScroll: {
    flex: 1,
  },
  conversationItem: {
    marginBottom: 16,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  userMessage: {
    backgroundColor: '#E3F2FD',
    padding: 10,
    borderRadius: 6,
    marginBottom: 8,
  },
  aiMessage: {
    backgroundColor: '#F3E5F5',
    padding: 10,
    borderRadius: 6,
    marginBottom: 4,
  },
  messageLabel: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#666',
    marginBottom: 4,
  },
  messageText: {
    fontSize: 14,
    lineHeight: 20,
    color: '#333',
  },
  timestamp: {
    fontSize: 10,
    color: '#999',
    textAlign: 'right',
  },
  emptyText: {
    textAlign: 'center',
    color: '#666',
    fontStyle: 'italic',
    marginTop: 20,
  },
});

export default App;