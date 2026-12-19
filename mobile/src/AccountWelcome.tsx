import React,{useEffect,useState} from 'react';
import {KeyboardAvoidingView,Modal,Platform,ScrollView,StyleSheet} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {managedAuth,managedAuthEnabled} from './managed-auth';
import {ManagedAccount} from './ManagedAccount';
const KEY='daari-account-welcome-v1';
/** Account onboarding never obstructs a running journey or an urgent incident. */
export function AccountWelcome({allowed,onRefresh}:{allowed:boolean,onRefresh:()=>void}){
 const [open,setOpen]=useState(false);
 useEffect(()=>{let active=true;if(managedAuthEnabled)void Promise.all([AsyncStorage.getItem(KEY),managedAuth().state()]).then(([seen,state])=>{if(active&&!seen&&!state.user)setOpen(true)}).catch(()=>{});return()=>{active=false}},[]);
 function close(){setOpen(false);void AsyncStorage.setItem(KEY,'seen').catch(()=>{})}
 return <Modal visible={open&&allowed} animationType="slide" onRequestClose={close}><SafeAreaView style={s.safe}><KeyboardAvoidingView style={s.fill} behavior={Platform.OS==='ios'?'padding':undefined}><ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled"><ManagedAccount onRefresh={onRefresh} onContinue={close}/></ScrollView></KeyboardAvoidingView></SafeAreaView></Modal>
}
const s=StyleSheet.create({safe:{flex:1,backgroundColor:'#f1f5ec'},fill:{flex:1},content:{padding:18,paddingBottom:32}});
