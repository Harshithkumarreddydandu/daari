import React,{useState} from 'react';
import {Pressable,StyleSheet,Text,View} from 'react-native';

const PROVIDERS=[
 {id:'oem',title:'Connected-Car OEM API',subtitle:'Automaker telematics (requires official crash webhook API & sandbox)'},
 {id:'fleet',title:'Telematics Adapter',subtitle:'Authorized commercial crash-event service (requires provider credentials)'}
] as const;

export function VehicleConnection(){
 const [selected,setSelected]=useState<'oem'|'fleet'>('oem'),[notice,setNotice]=useState('No vehicle maker or telematics API is connected yet.');
 return <View style={styles.panel}>
  <View style={styles.headerRow}>
   <Text style={styles.title}>Connected-car alerts</Text>
   <View style={styles.badge}><Text style={styles.badgeText}>NOT CONNECTED</Text></View>
  </View>
  <Text style={styles.body}>Link an authorized car crash or airbag API once official automaker integration is configured.</Text>
  <Text style={styles.label}>FUTURE PROVIDER ADAPTER</Text>
  <View style={styles.list}>
   {PROVIDERS.map(item=><Pressable key={item.id} accessibilityRole="radio" accessibilityState={{checked:selected===item.id}} style={[styles.option,selected===item.id&&styles.optionActive]} onPress={()=>{setSelected(item.id);setNotice('Provider integration stays disabled until official OEM crash API access and sandbox are verified.')}}>
    <Text style={styles.subhead}>{item.title}</Text>
    <Text style={styles.small}>{item.subtitle}</Text>
   </Pressable>)}
  </View>
  <Pressable accessibilityRole="button" accessibilityState={{disabled:true}} style={styles.disabledBtn} onPress={()=>setNotice('Cannot connect yet: no car manufacturer or telematics crash API is integrated in this build.')}>
   <Text style={styles.disabledText}>Connect vehicle account (OEM API required)</Text>
  </Pressable>
  <View style={styles.box}>
   <Text style={styles.subhead}>Phone protection always works without a car</Text>
   <Text style={styles.small}>• 1-tap 112 / 100 Police / 108 Ambulance{"\n"}• Closest hospitals & police with tap-to-call{"\n"}• Trusted-contact SMS, live GPS & foreground monitor</Text>
  </View>
  <Text style={styles.status}>{notice}</Text>
  <Text style={styles.small}>Note: Standard car Bluetooth audio or airbags do not expose crash events to phone apps.</Text>
 </View>;
}

const styles=StyleSheet.create({
 panel:{gap:12,padding:16,borderRadius:16,backgroundColor:'#f3f6f1'},
 headerRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8,flexWrap:'wrap'},
 title:{fontSize:20,fontWeight:'700',color:'#183f35'},
 badge:{backgroundColor:'#f3eddb',paddingHorizontal:10,paddingVertical:4,borderRadius:999},
 badgeText:{fontSize:11,fontWeight:'700',color:'#7a3a22'},
 label:{fontSize:10,fontWeight:'700',letterSpacing:1,color:'#526349'},
 body:{fontSize:14,color:'#40594c',lineHeight:21},
 list:{gap:8},
 option:{padding:12,borderRadius:12,backgroundColor:'#ffffff',borderWidth:1,borderColor:'#dfe5d6',gap:3},
 optionActive:{borderColor:'#183f35',backgroundColor:'#eef4eb'},
 subhead:{fontSize:14,fontWeight:'700',color:'#183f35'},
 small:{fontSize:13,color:'#526349',lineHeight:19},
 disabledBtn:{padding:14,minHeight:48,borderRadius:12,backgroundColor:'#e3e9df',alignItems:'center',justifyContent:'center'},
 disabledText:{color:'#526349',fontWeight:'700',fontSize:14},
 box:{padding:12,borderRadius:12,backgroundColor:'#ffffff',borderWidth:1,borderColor:'#dfe5d6',gap:4},
 status:{color:'#7a3a22',fontWeight:'700',fontSize:13,lineHeight:19}
});
