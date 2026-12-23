package app.familyfirst.mobile;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(FamilyWidgetsPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
