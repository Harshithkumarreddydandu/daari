import React from 'react';
import {StyleSheet,Text,View} from 'react-native';

export function VehicleConnection(){
 return <View style={styles.panel}>
  <View style={styles.headerRow}>
   <Text style={styles.title}>Vehicle & telemetry alerts</Text>
   <View style={styles.badge}><Text style={styles.badgeText}>NOT CONNECTED</Text></View>
  </View>
  <Text style={styles.body}>Optional adapter for vehicles whose manufacturer or authorized telematics service supports signed crash or airbag-deployment events.</Text>
  <View style={styles.box}>
   <Text style={styles.subhead}>Always available without a car</Text>
   <Text style={styles.body}>• Quick dial 112 / 100 Police / 108 Ambulance{"\n"}• Trusted-contact calls, SMS & live SOS GPS{"\n"}• Nearby hospitals & police directory search{"\n"}• Opt-in foreground phone accident monitor</Text>
  </View>
  <View style={styles.box}>
   <Text style={styles.subhead}>Why car telemetry is inactive</Text>
   <Text style={styles.body}>Standard Bluetooth audio/handsfree or airbags do not expose crash events to mobile apps. Supporting specific vehicles requires an authorized OEM/telematics API adapter, owner consent, freshness checks, and an approved receiver.</Text>
  </View>
  <Text style={styles.status}>Status: No OEM or telematics provider is connected in this build.</Text>
 </View>;
}

const styles=StyleSheet.create({
 panel:{gap:12,padding:16,borderRadius:16,backgroundColor:'#f3f6f1'},
 headerRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8,flexWrap:'wrap'},
 title:{fontSize:20,fontWeight:'700',color:'#183f35'},
 badge:{backgroundColor:'#f3eddb',paddingHorizontal:10,paddingVertical:4,borderRadius:999},
 badgeText:{fontSize:11,fontWeight:'700',color:'#7a3a22'},
 box:{padding:12,borderRadius:12,backgroundColor:'#ffffff',borderWidth:1,borderColor:'#dfe5d6',gap:4},
 subhead:{fontSize:14,fontWeight:'700',color:'#183f35'},
 body:{fontSize:14,color:'#526349',lineHeight:21},
 status:{color:'#7a3a22',fontWeight:'700',fontSize:13,lineHeight:20}
});
