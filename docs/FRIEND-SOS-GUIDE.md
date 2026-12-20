# Daari SOS — friends test guide

ఇది పరీక్షల కోసం ఇచ్చే build. Police/hospital/ambulanceకి automatic dispatch జరిగిందని భావించవద్దు.

## ముందుగా సిద్ధం చేయండి

SOS → Trusted contactsలో మీకు తెలిసిన, పరీక్షకు అంగీకరించిన వ్యక్తిని save చేయండి. Androidలో automatic primary-contact calling కావాలంటే ఆ switchను మీరే ఆన్ చేసి phone permission ఇవ్వండి. iPhone callకు system confirmation అవసరం. SMS appలో Send నొక్కేవరకు message పంపబడదు.

Precise location, notifications, అవసరమైతే active-SOS background location permissions ఇవ్వండి. Accident monitoring ఇంకా experimental; app తెరిచి ఉన్నప్పుడే పని చేస్తుంది. నిజమైన accident detectionగా పరీక్షలు పూర్తి కాలేదు.

## SOS ఉపయోగించడం

1. SOSలో **Accident** లేదా తగిన emergency type ఎంచుకుని **Activate SOS** నొక్కండి. తప్పుగా ప్రారంభిస్తే countdownలో **Cancel** చేయండి.
2. **Nearby help → Use GPS to find nearby help** ద్వారా directory listings చూడండి. Listing number ఉంటే **Call** లేదా **Review SOS SMS** ఎంచుకోండి. SMSలో recipient, incident వివరాలు, recorded location pin ఉంటాయి; SMS appలో మీరు review చేసి Send చేయాలి. Listing/number ఉండటం వలన ఆ service emergency request లేదా SMS తీసుకుంటుందని నిర్ధారణ కాదు.
3. Directory అందుబాటులో లేకపోతే Google Mapsలో hospitals, police stations లేదా ambulance services వెతికే బటన్లు వాడండి. అత్యవసర అవసరానికి ప్రత్యక్ష phone emergency calling అందుబాటులో ఉంటుంది. Emergency service numbersకి test calls చేయవద్దు.

## Location pin మరియు moving live location

Daari active SOS సమయంలో phoneలో GPS coordinates update చేస్తుంది. SMSలోని pin **record చేసిన సమయానికి చెందిన snapshot**; recipient phoneలో అది కదలదు. Moving live location కోసం **Power-button SOS & live sharing** తెరిచి Google Maps → profile → Location sharing → New shareలో trusted person, duration ఎంచుకుని sharingను Mapsలో నిర్ధారించండి. Location/internet permissions మరియు network అవసరం. ఇది Daariలో automaticగా ప్రారంభం కాదు.

## Power / Side button SOS

మీ phoneలో built-in Emergency SOSను ప్రత్యేకంగా configure చేయండి. Apple India instructionsలో Side button మూడు presses ఉన్నాయి. Supported Android phonesకు Google సాధారణంగా ఐదు లేదా ఎక్కువ Power presses సూచిస్తుంది; manufacturer options మారవచ్చు. ఈ చర్య phone యొక్క built-in emergency serviceను ప్రారంభిస్తుంది. Phone emergency contacts మరియు Daari trusted contacts వేర్వేరుగా configure చేయాలి.

Official instructions: [Apple India SOS](https://support.apple.com/en-in/guide/iphone/iph3c99374c/ios), [Android SOS](https://support.google.com/android/answer/9319337), [Google Maps live sharing](https://support.google.com/maps/answer/15437054).

Friends testingలో ordinary consenting contactతో calling/SMS handoff, incorrect permissions, GPS freshness మరియు SOS cancellationను పరీక్షించండి. A call screen లేదా sent draft అనేది pickup, delivery లేదా dispatch acknowledgement కాదు.
