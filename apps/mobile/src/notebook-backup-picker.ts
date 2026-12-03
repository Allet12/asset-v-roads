import * as Documents from 'expo-document-picker';
import {File,Paths} from 'expo-file-system';
export async function pickNotebookBackup(){const response=await Documents.getDocumentAsync({type:'application/json',copyToCacheDirectory:true,multiple:false});if(response.canceled||!response.assets[0])return null;const item=response.assets[0],file=new File(item.uri);try{if(file.size>60*1024*1024)throw Error('Select an encrypted notebook backup under 60 MB.');return await file.text();}finally{if(item.uri.startsWith(Paths.cache.uri)&&file.exists)file.delete();}}
